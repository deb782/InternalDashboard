import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getProjects, getExpenses, getExpenseStats, getSettings } from '@/lib/data';
import { effectiveProjectFilter, canRaiseExpense, canApproveStage1, canApproveStage2, isSiteManager } from '@/lib/permissions';
import { inr, fmtDate } from '@/lib/format';
import ProjectFilter from '@/components/ProjectFilter';
import StatusFilter from '@/components/expenses/StatusFilter';
import RaiseExpenseForm from '@/components/expenses/RaiseExpenseForm';
import ApproveRejectButtons from '@/components/expenses/ApproveRejectButtons';

export default async function ExpensesPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  const user = session.user;
  const projects = await getProjects();
  const projectFilter = effectiveProjectFilter(user, searchParams?.project);
  const statusFilter = searchParams?.status || 'all';

  const [list, stats, settings] = await Promise.all([
    getExpenses(projectFilter, statusFilter),
    getExpenseStats(projectFilter),
    getSettings(),
  ]);

  const currentProjectName = isSiteManager(user)
    ? (projects.find((p) => p.id === user.projectId)?.name || 'No project assigned')
    : null;
  const raisableProjects = isSiteManager(user) ? projects.filter((p) => p.id === user.projectId) : projects;

  function badgeClass(status) {
    if (status === 'Approved') return 'badge-approved';
    if (status === 'Rejected') return 'badge-rejected';
    return 'badge-pending';
  }

  return (
    <>
      <div className="topbar">
        <h2>Expenses & Approvals</h2>
        <ProjectFilter projects={projects} currentProjectId={projectFilter} currentProjectName={currentProjectName} />
      </div>
      <div className="content">
        <div className="kpi-row">
          <div className="kpi-card red"><div className="label">Total Approved Expenses</div><div className="value">{inr(stats.approved)}</div></div>
          <div className="kpi-card amber"><div className="label">Pending Approval</div><div className="value">{inr(stats.pendingTotal)}</div><div className="sub">{stats.pendingCount} request(s)</div></div>
          <div className="kpi-card"><div className="label">Rejected</div><div className="value">{inr(stats.rejected)}</div></div>
          <div className="kpi-card"><div className="label">Approval Threshold</div><div className="value">{inr(settings.mgmtApprovalThreshold)}</div><div className="sub">Above this, Management sign-off required</div></div>
        </div>

        <div className="panel">
          <div className="toolbar">
            <StatusFilter current={statusFilter} />
            <div className="spacer" />
            {canRaiseExpense(user) && raisableProjects.length > 0 && <RaiseExpenseForm projects={raisableProjects} />}
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Project</th><th>Category</th><th>Description</th><th>Amount</th><th>Raised By</th><th>Date</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {list.map((e) => {
                  const canAct =
                    (e.status === 'Pending Accounts' && canApproveStage1(user)) ||
                    (e.status === 'Pending Management' && canApproveStage2(user));
                  return (
                    <tr key={e.id}>
                      <td>{e.project_name}</td>
                      <td>{e.category}</td>
                      <td>{e.description}</td>
                      <td>{inr(e.amount)}</td>
                      <td>{e.raised_by_name || '—'}</td>
                      <td>{fmtDate(e.raised_date)}</td>
                      <td><span className={`badge ${badgeClass(e.status)}`}>{e.status}</span></td>
                      <td>{canAct ? <ApproveRejectButtons expenseId={e.id} /> : null}</td>
                    </tr>
                  );
                })}
                {list.length === 0 && <tr><td colSpan={8} className="muted">No expenses match this filter.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ fontSize: 11, marginTop: 12 }}>
            Approval flow: Site Manager raises → Accounts approves (Stage 1) → if amount exceeds {inr(settings.mgmtApprovalThreshold)}, Management gives final approval → Approved. Admin can approve/reject at any stage.
          </p>
        </div>
      </div>
    </>
  );
}
