'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function DeleteProjectButton({ project }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [impact, setImpact] = useState(null);
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function openImpact() {
    setOpen(true);
    setLoading(true);
    setError('');
    const res = await fetch(`/api/projects/${project.id}`);
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setError(data.error || 'Could not load project details.'); return; }
    setImpact(data);
  }

  async function confirmDelete() {
    setDeleting(true);
    setError('');
    const res = await fetch(`/api/projects/${project.id}`, { method: 'DELETE' });
    const data = await res.json();
    setDeleting(false);
    if (!res.ok) { setError(data.error || 'Could not delete project.'); return; }
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return <button className="btn btn-reject btn-sm" onClick={openImpact}>Delete</button>;
  }

  return (
    <div className="danger-confirm">
      {loading && <p className="muted" style={{ fontSize: 12.5 }}>Loading impact…</p>}
      {impact && (
        <>
          <p style={{ fontSize: 13, marginTop: 0 }}>
            Deleting <strong>{project.name}</strong> will permanently remove:
          </p>
          <ul style={{ fontSize: 12.5, margin: '0 0 10px', paddingLeft: 18 }}>
            <li>{impact.units} inventory unit{impact.units === 1 ? '' : 's'} (and their payments)</li>
            <li>{impact.expenses} expense record{impact.expenses === 1 ? '' : 's'}</li>
            <li>{impact.stockItems} stock item{impact.stockItems === 1 ? '' : 's'} (and their ledger entries)</li>
          </ul>
          {impact.assignedUsers.length > 0 ? (
            <div className="error-box">
              Blocked: {impact.assignedUsers.map((u) => `${u.name} (${u.role})`).join(', ')} {impact.assignedUsers.length === 1 ? 'is' : 'are'} still
              assigned to this project. Reassign or deactivate {impact.assignedUsers.length === 1 ? 'them' : 'them'} from Admin → Users first.
            </div>
          ) : (
            <>
              <p style={{ fontSize: 12.5 }}>This cannot be undone. Type the project name to confirm:</p>
              <input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={project.name}
                style={{ width: '100%', padding: '7px 9px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12.5, marginBottom: 10 }}
              />
            </>
          )}
        </>
      )}
      {error && <div className="error-box">{error}</div>}
      <div style={{ display: 'flex', gap: 8 }}>
        {impact && impact.assignedUsers.length === 0 && (
          <button
            className="btn btn-reject btn-sm"
            disabled={deleting || confirmText !== project.name}
            onClick={confirmDelete}
          >
            {deleting ? 'Deleting…' : 'Permanently Delete'}
          </button>
        )}
        <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
