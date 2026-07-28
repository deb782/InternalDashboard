import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getProjects, getRevenueStats, getSoldUnits } from '@/lib/data';
import { effectiveProjectFilter, canRecordPayment } from '@/lib/permissions';
import { inr } from '@/lib/format';
import ProjectFilter from '@/components/ProjectFilter';
import PaymentActions from '@/components/revenue/PaymentActions';

export default async function RevenuePage({ searchParams }) {
  const session = await getServerSession(authOptions);
  const user = session.user;
  const projects = await getProjects();
  const projectFilter = effectiveProjectFilter(user, searchParams?.project);
  const canPay = canRecordPayment(user);

  const [rev, soldUnits] = await Promise.all([
    getRevenueStats(projectFilter),
    getSoldUnits(projectFilter),
  ]);

  const currentProjectName = user.role === 'Site Manager'
    ? (projects.find((p) => p.id === user.projectId)?.name || 'No project assigned')
    : null;

  return (
    <>
      <div className="topbar">
        <h2>Revenue</h2>
        <ProjectFilter projects={projects} currentProjectId={projectFilter} currentProjectName={currentProjectName} />
      </div>
      <div className="content">
        <div className="kpi-row">
          <div className="kpi-card green"><div className="label">Revenue Accrued</div><div className="value">{inr(rev.accrued)}</div></div>
          <div className="kpi-card green"><div className="label">Revenue Received</div><div className="value">{inr(rev.received)}</div></div>
          <div className="kpi-card amber"><div className="label">Revenue Receivable</div><div className="value">{inr(rev.receivable)}</div></div>
        </div>
        <div className="panel">
          <h3>Sold Units — Payment Status</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Unit No</th><th>Project</th><th>Buyer</th><th>Accrued</th><th>Received</th><th>Receivable</th><th>Action</th></tr>
              </thead>
              <tbody>
                {soldUnits.map((u) => (
                  <tr key={u.id}>
                    <td>{u.unit_no}</td>
                    <td>{u.project_name}</td>
                    <td>{u.buyer}</td>
                    <td>{inr(u.sale_value)}</td>
                    <td>{inr(u.received)}</td>
                    <td>{inr(u.sale_value - u.received)}</td>
                    <td>{canPay ? <PaymentActions unit={u} /> : null}</td>
                  </tr>
                ))}
                {soldUnits.length === 0 && <tr><td colSpan={7} className="muted">No sold units in this selection.</td></tr>}
              </tbody>
            </table>
          </div>
          {!canPay && <p className="muted" style={{ fontSize: 11.5, marginTop: 10 }}>View-only for your role. Admin/Accounts can record incoming payments.</p>}
        </div>
      </div>
    </>
  );
}
