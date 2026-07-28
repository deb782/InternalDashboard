'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ROLES } from '@/lib/constants';

export default function CreateUserForm({ projects }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Site Manager');
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null); // { email, tempPassword }

  async function submit() {
    setBusy(true);
    setError('');
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, role, projectId: role === 'Site Manager' ? projectId : null }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not create user.'); return; }
    setCreated({ email: email.trim().toLowerCase(), tempPassword: data.tempPassword });
    setName(''); setEmail('');
    router.refresh();
  }

  if (created) {
    return (
      <div className="panel" style={{ background: 'var(--green-bg)', borderColor: 'var(--green)' }}>
        <h3 style={{ color: 'var(--green)' }}>Account created</h3>
        <p style={{ fontSize: 13 }}>
          Share these sign-in details with the new user. They will be asked to set their own password on first login.
        </p>
        <p style={{ fontSize: 13 }}><strong>Email:</strong> {created.email}<br /><strong>Temporary password:</strong> {created.tempPassword}</p>
        <button className="btn btn-ghost btn-sm" onClick={() => setCreated(null)}>Add another user</button>
      </div>
    );
  }

  if (!open) {
    return <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>+ Add User</button>;
  }

  return (
    <div className="inline-form">
      <div><label>Full Name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya Nair" /></div>
      <div><label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@yourcompany.com" /></div>
      <div>
        <label>Role</label>
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          {ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>
      {role === 'Site Manager' && (
        <div>
          <label>Assigned Project</label>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      )}
      <div className="form-actions">
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>Create Account</button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <div className="error-box" style={{ gridColumn: '1/-1' }}>{error}</div>}
    </div>
  );
}
