'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AddUnitForm({ projects }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [unitNo, setUnitNo] = useState('');
  const [type, setType] = useState('');
  const [sizeSqft, setSizeSqft] = useState('');
  const [saleValue, setSaleValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setBusy(true);
    setError('');
    const res = await fetch('/api/units', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, unitNo, type, sizeSqft, saleValue }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not create unit.'); return; }
    setOpen(false);
    setUnitNo(''); setType(''); setSizeSqft(''); setSaleValue('');
    router.refresh();
  }

  if (!open) {
    return <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>+ Add Unit</button>;
  }

  return (
    <div className="inline-form">
      <div>
        <label>Project</label>
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div><label>Unit No</label><input value={unitNo} onChange={(e) => setUnitNo(e.target.value)} placeholder="e.g. A101" /></div>
      <div><label>Type</label><input value={type} onChange={(e) => setType(e.target.value)} placeholder="e.g. 2BHK" /></div>
      <div><label>Size (sqft)</label><input type="number" value={sizeSqft} onChange={(e) => setSizeSqft(e.target.value)} /></div>
      <div><label>Rate / Sale Value (₹)</label><input type="number" value={saleValue} onChange={(e) => setSaleValue(e.target.value)} /></div>
      <div className="form-actions">
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>Save Unit</button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <div className="error-box" style={{ gridColumn: '1/-1' }}>{error}</div>}
    </div>
  );
}
