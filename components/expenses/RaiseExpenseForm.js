'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EXPENSE_CATEGORIES } from '@/lib/constants';

export default function RaiseExpenseForm({ projects }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!description.trim() || !amount || Number(amount) <= 0) {
      setError('Enter a description and a valid amount.');
      return;
    }
    setBusy(true);
    setError('');
    const res = await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, category, description, amount }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not submit expense.'); return; }
    setOpen(false);
    setDescription(''); setAmount('');
    router.refresh();
  }

  if (!open) {
    return <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>+ Raise Expense</button>;
  }

  return (
    <div className="inline-form">
      <div>
        <label>Project</label>
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div>
        <label>Category</label>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div style={{ gridColumn: 'span 2' }}>
        <label>Description</label>
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Cement delivery batch 4" />
      </div>
      <div>
        <label>Amount (₹)</label>
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 250000" />
      </div>
      <div className="form-actions">
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>Submit for Approval</button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <div className="error-box" style={{ gridColumn: '1/-1' }}>{error}</div>}
    </div>
  );
}
