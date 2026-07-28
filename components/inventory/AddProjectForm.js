'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AddProjectForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!name.trim()) { setError('Project name is required.'); return; }
    setBusy(true);
    setError('');
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, location }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not create project.'); return; }
    setOpen(false);
    setName('');
    setLocation('');
    router.refresh();
  }

  if (!open) {
    return <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>+ Add Project</button>;
  }

  return (
    <div className="inline-form">
      <div><label>Project Name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Green Valley Residency" /></div>
      <div><label>Location</label><input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Pune" /></div>
      <div className="form-actions">
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>Save Project</button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <div className="error-box" style={{ gridColumn: '1/-1' }}>{error}</div>}
    </div>
  );
}
