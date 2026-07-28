'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function StockEntryForm({ item }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('Inward');
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!qty || Number(qty) <= 0) { setError('Enter a valid quantity.'); return; }
    setBusy(true);
    setError('');
    const res = await fetch(`/api/stock/${item.id}/entry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, qty, note }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not save entry.'); return; }
    setOpen(false);
    setQty(''); setNote('');
    router.refresh();
  }

  if (open) {
    return (
      <div style={{ whiteSpace: 'normal', minWidth: 220, display: 'grid', gap: 6 }}>
        <select value={type} onChange={(e) => setType(e.target.value)} style={{ padding: '5px 7px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 5 }}>
          <option value="Inward">Inward (Receipt)</option>
          <option value="Outward">Outward (Issue)</option>
        </select>
        <input type="number" placeholder={`Quantity (${item.uom})`} value={qty} onChange={(e) => setQty(e.target.value)} style={{ padding: '5px 7px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 5 }} />
        <input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} style={{ padding: '5px 7px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 5 }} />
        {error && <span style={{ color: 'var(--red)', fontSize: 11 }}>{error}</span>}
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>Save Entry</button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </div>
    );
  }

  return <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Add Entry</button>;
}
