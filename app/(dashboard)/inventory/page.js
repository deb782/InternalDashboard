import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getProjects, getInventoryStats, getInventoryByType, getUnits } from '@/lib/data';
import { effectiveProjectFilter, canEditInventory } from '@/lib/permissions';
import { inr } from '@/lib/format';
import ProjectFilter from '@/components/ProjectFilter';
import AddProjectForm from '@/components/inventory/AddProjectForm';
import AddUnitForm from '@/components/inventory/AddUnitForm';
import UnitActions from '@/components/inventory/UnitActions';
import DeleteProjectButton from '@/components/inventory/DeleteProjectButton';

export default async function InventoryPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  const user = session.user;
  const projects = await getProjects();
  const projectFilter = effectiveProjectFilter(user, searchParams?.project);
  const canEdit = canEditInventory(user);

  const [inv, byType, units] = await Promise.all([
    getInventoryStats(projectFilter),
    getInventoryByType(projectFilter),
    getUnits(projectFilter),
  ]);

  const currentProjectName = user.role === 'Site Manager'
    ? (projects.find((p) => p.id === user.projectId)?.name || 'No project assigned')
    : null;

  return (
    <>
      <div className="topbar">
        <h2>Project Inventory</h2>
        <ProjectFilter projects={projects} currentProjectId={projectFilter} currentProjectName={currentProjectName} />
      </div>
      <div className="content">
        <div className="kpi-row">
          <div className="kpi-card"><div className="label">Total Inventory</div><div className="value">{inv.total} units</div></div>
          <div className="kpi-card green"><div className="label">Sold</div><div className="value">{inv.sold} units</div></div>
          <div className="kpi-card"><div className="label">Available</div><div className="value">{inv.available} units</div></div>
        </div>

        {canEdit && (
          <div className="panel">
            <div className="toolbar">
              <h3 style={{ margin: 0 }}>Projects</h3>
              <div className="spacer" />
              <AddProjectForm />
            </div>
            {projects.map((p) => (
              <div key={p.id} className="project-row">
                <div>
                  <strong>{p.name}</strong>
                  {p.location && <span className="meta"> · {p.location}</span>}
                </div>
                <DeleteProjectButton project={p} />
              </div>
            ))}
            {projects.length === 0 && <p className="muted" style={{ fontSize: 12.5 }}>No projects yet — add one above.</p>}
          </div>
        )}

        <div className="panel">
          <h3>Breakdown by Unit Type</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Type</th><th>Total</th><th>Sold</th><th>Available</th><th>% Sold</th></tr>
              </thead>
              <tbody>
                {byType.map((b) => (
                  <tr key={b.type}>
                    <td>{b.type}</td>
                    <td>{b.total}</td>
                    <td>{b.sold}</td>
                    <td>{b.total - b.sold}</td>
                    <td>{Math.round((b.sold / b.total) * 100)}%</td>
                  </tr>
                ))}
                {byType.length === 0 && <tr><td colSpan={5} className="muted">No units yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <div className="toolbar">
            <h3 style={{ margin: 0 }}>Unit-Level Inventory</h3>
            <div className="spacer" />
            {canEdit && projects.length > 0 && <AddUnitForm projects={projects} />}
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Unit No</th><th>Project</th><th>Type</th><th>Size</th><th>Rate/Value</th><th>Status</th><th>Buyer</th><th>Action</th></tr>
              </thead>
              <tbody>
                {units.map((u) => (
                  <tr key={u.id}>
                    <td>{u.unit_no}</td>
                    <td>{u.project_name}</td>
                    <td>{u.type}</td>
                    <td>{u.size_sqft} sqft</td>
                    <td>{inr(u.sale_value)}</td>
                    <td><span className={`badge ${u.status === 'Sold' ? 'badge-sold' : 'badge-avail'}`}>{u.status}</span></td>
                    <td>{u.buyer || '—'}</td>
                    <td>{canEdit ? <UnitActions unit={u} /> : null}</td>
                  </tr>
                ))}
                {units.length === 0 && <tr><td colSpan={8} className="muted">No units yet — use Admin → Import Data to bulk-load your inventory, or add units above.</td></tr>}
              </tbody>
            </table>
          </div>
          {!canEdit && <p className="muted" style={{ fontSize: 11.5, marginTop: 10 }}>View-only for your role. Only Admin can mark units sold or cancel a sale.</p>}
        </div>
      </div>
    </>
  );
}
