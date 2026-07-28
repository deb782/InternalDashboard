import { query } from '@/lib/db';
import { NO_PROJECT } from '@/lib/permissions';

function projectClause(projectId, paramIndex) {
  if (projectId === NO_PROJECT) {
    // Site Manager with no assigned project: must return zero rows, never
    // fall through to "all projects".
    return { clause: 'WHERE 1=0', params: [] };
  }
  if (projectId && projectId !== 'all') {
    return { clause: `WHERE project_id = $${paramIndex}`, params: [projectId] };
  }
  return { clause: '', params: [] };
}

export async function getProjects() {
  const { rows } = await query('SELECT id, name, location FROM projects ORDER BY name ASC');
  return rows;
}

export async function getProjectMap() {
  const projects = await getProjects();
  const map = {};
  projects.forEach((p) => { map[p.id] = p.name; });
  return map;
}

// Everything that would be affected by deleting a project - shown to Admin
// before they confirm, and used to decide whether deletion should be blocked
// (a project with users still assigned to it cannot be deleted outright).
export async function getProjectImpact(projectId) {
  const [{ rows: unitRows }, { rows: expenseRows }, { rows: stockRows }, { rows: userRows }] = await Promise.all([
    query('SELECT COUNT(*)::int AS count FROM units WHERE project_id = $1', [projectId]),
    query('SELECT COUNT(*)::int AS count FROM expenses WHERE project_id = $1', [projectId]),
    query('SELECT COUNT(*)::int AS count FROM stock_items WHERE project_id = $1', [projectId]),
    query('SELECT name, email, role FROM users WHERE project_id = $1 ORDER BY name ASC', [projectId]),
  ]);
  return {
    units: unitRows[0].count,
    expenses: expenseRows[0].count,
    stockItems: stockRows[0].count,
    assignedUsers: userRows,
  };
}

export async function getSettings() {
  const { rows } = await query('SELECT mgmt_approval_threshold FROM settings WHERE id = 1');
  return { mgmtApprovalThreshold: Number(rows[0]?.mgmt_approval_threshold || 500000) };
}

export async function getInventoryStats(projectId) {
  const { clause, params } = projectClause(projectId, 1);
  const { rows } = await query(
    `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='Sold')::int AS sold FROM units ${clause}`,
    params
  );
  const total = rows[0]?.total || 0;
  const sold = rows[0]?.sold || 0;
  return { total, sold, available: total - sold };
}

export async function getInventoryByType(projectId) {
  const { clause, params } = projectClause(projectId, 1);
  const { rows } = await query(
    `SELECT type, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='Sold')::int AS sold
     FROM units ${clause} GROUP BY type ORDER BY type ASC`,
    params
  );
  return rows;
}

export async function getUnits(projectId) {
  const { clause, params } = projectClause(projectId, 1);
  const { rows } = await query(
    `SELECT u.id, u.project_id, p.name AS project_name, u.unit_no, u.type, u.size_sqft,
            u.sale_value, u.status, u.buyer, u.sale_date, u.received
     FROM units u JOIN projects p ON p.id = u.project_id
     ${clause}
     ORDER BY p.name ASC, u.unit_no ASC`,
    params
  );
  return rows;
}

export async function getSoldUnits(projectId) {
  const units = await getUnits(projectId);
  return units.filter((u) => u.status === 'Sold');
}

export async function getRevenueStats(projectId) {
  const { clause, params } = projectClause(projectId, 1);
  const where = clause ? `${clause} AND status='Sold'` : `WHERE status='Sold'`;
  const { rows } = await query(
    `SELECT COALESCE(SUM(sale_value),0) AS accrued, COALESCE(SUM(received),0) AS received FROM units ${where}`,
    params
  );
  const accrued = Number(rows[0]?.accrued || 0);
  const received = Number(rows[0]?.received || 0);
  return { accrued, received, receivable: accrued - received };
}

export async function getExpenses(projectId, statusFilter) {
  if (projectId === NO_PROJECT) return [];

  const params = [];
  const conditions = [];
  if (projectId && projectId !== 'all') {
    params.push(projectId);
    conditions.push(`e.project_id = $${params.length}`);
  }
  if (statusFilter && statusFilter !== 'all') {
    params.push(statusFilter);
    conditions.push(`e.status = $${params.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT e.id, e.project_id, p.name AS project_name, e.category, e.description, e.amount,
            e.status, e.raised_date, u.name AS raised_by_name, u.email AS raised_by_email
     FROM expenses e
     JOIN projects p ON p.id = e.project_id
     LEFT JOIN users u ON u.id = e.raised_by
     ${where}
     ORDER BY e.raised_date DESC`,
    params
  );
  return rows;
}

export async function getExpenseStats(projectId) {
  const { clause, params } = projectClause(projectId, 1);
  const { rows } = await query(
    `SELECT
        COALESCE(SUM(amount) FILTER (WHERE status='Approved'),0) AS approved,
        COUNT(*) FILTER (WHERE status LIKE 'Pending%')::int AS pending_count,
        COALESCE(SUM(amount) FILTER (WHERE status LIKE 'Pending%'),0) AS pending_total,
        COALESCE(SUM(amount) FILTER (WHERE status='Rejected'),0) AS rejected,
        COUNT(*)::int AS count
     FROM expenses ${clause}`,
    params
  );
  const r = rows[0] || {};
  return {
    approved: Number(r.approved || 0),
    pendingCount: r.pending_count || 0,
    pendingTotal: Number(r.pending_total || 0),
    rejected: Number(r.rejected || 0),
    count: r.count || 0,
  };
}

export async function getExpenseLogs(expenseId) {
  const { rows } = await query(
    `SELECT l.action, l.remarks, l.by_role, l.created_at, u.name AS by_name
     FROM expense_logs l LEFT JOIN users u ON u.id = l.by_user
     WHERE l.expense_id = $1 ORDER BY l.created_at ASC`,
    [expenseId]
  );
  return rows;
}

export async function getStockItems(projectId) {
  const { clause, params } = projectClause(projectId, 1);
  const { rows } = await query(
    `SELECT si.id, si.project_id, p.name AS project_name, si.name, si.uom, si.opening
     FROM stock_items si JOIN projects p ON p.id = si.project_id
     ${clause}
     ORDER BY p.name ASC, si.name ASC`,
    params
  );
  const items = [];
  for (const item of rows) {
    const { rows: entryRows } = await query(
      `SELECT entry_type, qty, note, entry_date FROM stock_entries WHERE stock_item_id = $1 ORDER BY entry_date DESC`,
      [item.id]
    );
    const inward = entryRows.filter((e) => e.entry_type === 'Inward').reduce((s, e) => s + Number(e.qty), 0);
    const outward = entryRows.filter((e) => e.entry_type === 'Outward').reduce((s, e) => s + Number(e.qty), 0);
    items.push({
      ...item,
      opening: Number(item.opening),
      inward,
      outward,
      closing: Number(item.opening) + inward - outward,
      recentEntries: entryRows.slice(0, 3),
    });
  }
  return items;
}

export async function getUsers() {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.role, u.project_id, p.name AS project_name, u.active, u.created_at
     FROM users u LEFT JOIN projects p ON p.id = u.project_id
     ORDER BY u.created_at ASC`
  );
  return rows;
}
