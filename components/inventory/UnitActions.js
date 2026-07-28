'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UnitActions({ unit }) {
  const router = useRouter();
  const [mode, setMode] = useState(null); // null | 'sell'
  const [buyer, setBuyer] = useState('');
  const [saleValue, setSaleValue] = useState(unit.sale_value);
  const [saleDate, setSaleDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function confirmSell() {
    if (!buyer.trim()) { setError('Buyer name is required.'); return; }
    setBusy(true);
    setError('');
    const res = await fetch(`/api/units/${unit.id}/sell`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ buyer, saleValue, saleDate }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not mark unit sold.'); return; }
    setMode(null);
    router.refresh();
  }

  async function cancelSale() {
    if (!confirm(`Cancel the sale for unit ${unit.unit_no}? This clears the buyer and any recorded payments.`)) return;
    setBusy(true);
    const res = await fetch(`/api/units/${unit.id}/cancel`, { method: 'POST' });
    setBusy(false);
    if (res.ok) router.refresh();
  }

  if (mode === 'sell') {
    return (
      <div style={{ whiteSpace: 'normal', minWidth: 220, display: 'grid', gap: 6 }}>
        <input placeholder="Buyer name" value={buyer} onChange={(e) => setBuyer(e.target.value)} style={{ padding: '5px 7px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 5 }} />
        <input type="number" placeholder="Agreement value" value={saleValue} onChange={(e) => setSaleValue(e.target.value)} style={{ padding: '5px 7px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 5 }} />
        <input type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} style={{ padding: '5px 7px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 5 }} />
        {error && <span style={{ color: 'var(--red)', fontSize: 11 }}>{error}</span>}
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={confirmSell}>Confirm</button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setMode(null)}>Cancel</button>
        </div>
      </div>
    );
  }

  if (unit.status === 'Available') {
    return <button className="btn btn-approve btn-sm" onClick={() => setMode('sell')}>Mark Sold</button>;
  }
  return <button className="btn btn-reject btn-sm" disabled={busy} onClick={cancelSale}>Cancel Sale</button>;
}
