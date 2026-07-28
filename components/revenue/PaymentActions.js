'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function PaymentActions({ unit }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const receivable = Number(unit.sale_value) - Number(unit.received);

  async function submit() {
    if (!amount || Number(amount) <= 0) { setError('Enter a valid amount.'); return; }
    setBusy(true);
    setError('');
    const res = await fetch(`/api/units/${unit.id}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, date, note }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not record payment.'); return; }
    setOpen(false);
    setAmount(''); setNote('');
    router.refresh();
  }

  if (receivable <= 0) return <span className="badge badge-approved">Fully Paid</span>;

  if (open) {
    return (
      <div style={{ whiteSpace: 'normal', minWidth: 200, display: 'grid', gap: 6 }}>
        <input type="number" placeholder="Payment amount" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ padding: '5px 7px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 5 }} />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ padding: '5px 7px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 5 }} />
        <input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} style={{ padding: '5px 7px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 5 }} />
        {error && <span style={{ color: 'var(--red)', fontSize: 11 }}>{error}</span>}
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>Record</button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </div>
    );
  }

  return <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Record Payment</button>;
}
