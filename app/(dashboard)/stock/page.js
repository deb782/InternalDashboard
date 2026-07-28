import { Fragment } from 'react';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getProjects, getStockItems } from '@/lib/data';
import { effectiveProjectFilter, canEditStock, isSiteManager } from '@/lib/permissions';
import { fmtDate } from '@/lib/format';
import ProjectFilter from '@/components/ProjectFilter';
import AddStockItemForm from '@/components/stock/AddStockItemForm';
import StockEntryForm from '@/components/stock/StockEntryForm';

export default async function StockPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  const user = session.user;
  const projects = await getProjects();
  const projectFilter = effectiveProjectFilter(user, searchParams?.project);
  const canEdit = canEditStock(user);

  const items = await getStockItems(projectFilter);

  const currentProjectName = isSiteManager(user)
    ? (projects.find((p) => p.id === user.projectId)?.name || 'No project assigned')
    : null;
  const editableProjects = isSiteManager(user) ? projects.filter((p) => p.id === user.projectId) : projects;

  return (
    <>
      <div className="topbar">
        <h2>Stock Book</h2>
        <ProjectFilter projects={projects} currentProjectId={projectFilter} currentProjectName={currentProjectName} />
      </div>
      <div className="content">
        <div className="panel">
          <div className="toolbar">
            <h3 style={{ margin: 0 }}>Material Ledger</h3>
            <div className="spacer" />
            {canEdit && editableProjects.length > 0 && <AddStockItemForm projects={editableProjects} />}
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Item</th><th>Project</th><th>UOM</th><th>Opening</th><th>Inward</th><th>Outward</th><th>Closing</th><th>Action</th></tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <Fragment key={it.id}>
                    <tr>
                      <td>{it.name}</td>
                      <td>{it.project_name}</td>
                      <td>{it.uom}</td>
                      <td>{it.opening}</td>
                      <td>{it.inward}</td>
                      <td>{it.outward}</td>
                      <td><strong>{it.closing}</strong></td>
                      <td>{canEdit ? <StockEntryForm item={it} /> : null}</td>
                    </tr>
                    <tr>
                      <td colSpan={8} style={{ borderBottom: '1px solid var(--border)' }}>
                        <div className="muted" style={{ fontSize: 11 }}>
                          Recent: {it.recentEntries.length === 0 ? '—' : it.recentEntries.map((e, i) => (
                            <span key={i}>{i > 0 ? ' · ' : ''}{fmtDate(e.entry_date)}: {e.entry_type} {e.qty} {e.note ? `— ${e.note}` : ''}</span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                ))}
                {items.length === 0 && <tr><td colSpan={8} className="muted">No stock items yet — add one above or use Admin → Import Data.</td></tr>}
              </tbody>
            </table>
          </div>
          {!canEdit && <p className="muted" style={{ fontSize: 11.5, marginTop: 10 }}>View-only for your role. Admin/Site Manager can add inward or outward entries.</p>}
        </div>
      </div>
    </>
  );
}
