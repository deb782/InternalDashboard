import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import {
  getProjects, getInventoryStats, getRevenueStats, getExpenseStats, getExpenses,
} from '@/lib/data';
import { effectiveProjectFilter, canApproveStage1, canApproveStage2 } from '@/lib/permissions';
import { inr, fmtDate } from '@/lib/format';
import ProjectFilter from '@/components/ProjectFilter';
import DonutChart from '@/components/DonutChart';
import BarChart from '@/components/BarChart';
import ApproveRejectButtons from '@/components/expenses/ApproveRejectButtons';

export default async function DashboardPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  const user = session.user;
  const projects = await getProjects();
  const projectFilter = effectiveProjectFilter(user, searchParams?.project);

  const [inv, rev, exp] = await Promise.all([
    getInventoryStats(projectFilter),
    getRevenueStats(projectFilter),
    getExpenseStats(projectFilter),
  ]);

  const canApprove = canApproveStage1(user) || canApproveStage2(user);
  let pending = [];
  if (canApprove) {
    const all = await getExpenses(projectFilter, 'all');
    pending = all.filter((e) => {
      if (e.status === 'Pending Accounts') return canApproveStage1(user);
      if (e.status === 'Pending Management') return canApproveStage2(user);
      return false;
    });
  }

  const soldPct = inv.total ? Math.round((inv.sold / inv.total) * 100) : 0;
  const currentProjectName = user.role === 'Site Manager'
    ? (projects.find((p) => p.id === user.projectId)?.name || 'No project assigned')
    : null;

  return (
    <>
      <div className="topbar">
        <h2>Dashboard</h2>
        <ProjectFilter projects={projects} currentProjectId={projectFilter} currentProjectName={currentProjectName} />
      </div>
      <div className="content">
        <div className="kpi-row">
          <div className="kpi-card">
            <div className="label">Total Inventory</div>
            <div className="value">{inv.total} units</div>
            <div className="sub">{soldPct}% sold</div>
          </div>
          <div className="kpi-card green">
            <div className="label">Sold Inventory</div>
            <div className="value">{inv.sold} units</div>
          </div>
          <div className="kpi-card">
            <div className="label">Available Inventory</div>
            <div className="value">{inv.available} units</div>
          </div>
          <div className="kpi-card green">
            <div className="label">Revenue Accrued</div>
            <div className="value">{inr(rev.accrued)}</div>
          </div>
          <div className="kpi-card green">
            <div className="label">Revenue Received</div>
            <div className="value">{inr(rev.received)}</div>
          </div>
          <div className="kpi-card amber">
            <div className="label">Revenue Receivable</div>
            <div className="value">{inr(rev.receivable)}</div>
          </div>
          <div className="kpi-card red">
            <div className="label">Project Expenses (Approved)</div>
            <div className="value">{inr(exp.approved)}</div>
            <div className="sub">{exp.pendingCount} pending · {inr(exp.pendingTotal)}</div>
          </div>
        </div>

        <div className="two-col">
          <div className="panel">
            <h3>Inventory: Sold vs Available</h3>
            <DonutChart
              centerLabel="sold"
              segments={[
                { label: 'Sold', value: inv.sold, color: '#88b04b' },
                { label: 'Available', value: inv.available, color: '#074c61' },
              ]}
            />
          </div>
          <div className="panel">
            <h3>Revenue Breakdown</h3>
            <BarChart
              data={[
                { label: 'Accrued', value: rev.accrued, color: '#074c61' },
                { label: 'Received', value: rev.received, color: '#88b04b' },
                { label: 'Receivable', value: rev.receivable, color: '#a3761c' },
              ]}
            />
          </div>
        </div>

        {canApprove && (
          <div className="panel">
            <h3>Pending Your Approval ({pending.length})</h3>
            {pending.length === 0 && <p className="muted" style={{ fontSize: 12.5 }}>Nothing pending. All caught up.</p>}
            {pending.slice(0, 8).map((e) => (
              <div key={e.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <div><strong>{e.description}</strong> <span className="badge badge-pending">{e.status}</span></div>
                  <div className="muted" style={{ fontSize: 11.5 }}>
                    {e.project_name} · {e.category} · raised by {e.raised_by_name || 'Unknown'} on {fmtDate(e.raised_date)}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontWeight: 700 }}>{inr(e.amount)}</span>
                  <ApproveRejectButtons expenseId={e.id} />
                </div>
              </div>
            ))}
            {pending.length > 8 && <p className="muted" style={{ fontSize: 12 }}>+{pending.length - 8} more — see Expenses tab</p>}
          </div>
        )}
      </div>
    </>
  );
}
