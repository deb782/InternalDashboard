'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AddStockItemForm({ projects }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [name, setName] = useState('');
  const [uom, setUom] = useState('');
  const [opening, setOpening] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!name.trim() || !uom.trim()) { setError('Item name and unit of measure are required.'); return; }
    setBusy(true);
    setError('');
    const res = await fetch('/api/stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, name, uom, opening }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not create stock item.'); return; }
    setOpen(false);
    setName(''); setUom(''); setOpening('0');
    router.refresh();
  }

  if (!open) {
    return <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>+ Add Stock Item</button>;
  }

  return (
    <div className="inline-form">
      <div>
        <label>Project</label>
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div><label>Item Name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Cement" /></div>
      <div><label>Unit of Measure</label><input value={uom} onChange={(e) => setUom(e.target.value)} placeholder="e.g. Bags" /></div>
      <div><label>Opening Stock</label><input type="number" value={opening} onChange={(e) => setOpening(e.target.value)} /></div>
      <div className="form-actions">
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>Save Item</button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <div className="error-box" style={{ gridColumn: '1/-1' }}>{error}</div>}
    </div>
  );
}
