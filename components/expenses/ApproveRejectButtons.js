'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ApproveRejectButtons({ expenseId }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  async function approve() {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/expenses/${expenseId}/approve`, { method: 'POST' });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not approve.'); return; }
    router.refresh();
  }

  async function confirmReject() {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/expenses/${expenseId}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ remarks }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not reject.'); return; }
    setRejecting(false);
    router.refresh();
  }

  if (rejecting) {
    return (
      <div className="inline-form" style={{ gridTemplateColumns: '1fr auto auto' }}>
        <div>
          <label>Rejection reason</label>
          <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. missing invoice" />
        </div>
        <div className="form-actions" style={{ gridColumn: 'auto' }}>
          <button className="btn btn-reject btn-sm" disabled={busy} onClick={confirmReject}>Confirm Reject</button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setRejecting(false)}>Cancel</button>
        </div>
        {error && <div className="error-box" style={{ gridColumn: '1/-1' }}>{error}</div>}
      </div>
    );
  }

  return (
    <div className="actions-cell">
      <button className="btn btn-approve btn-sm" disabled={busy} onClick={approve}>Approve</button>
      <button className="btn btn-reject btn-sm" disabled={busy} onClick={() => setRejecting(true)}>Reject</button>
      {error && <span style={{ color: 'var(--red)', fontSize: 11 }}>{error}</span>}
    </div>
  );
}
