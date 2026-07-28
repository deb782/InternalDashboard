'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ThresholdForm({ initialValue }) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setBusy(true);
    setError('');
    setSaved(false);
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mgmtApprovalThreshold: value }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not save.'); return; }
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="field" style={{ maxWidth: 320 }}>
      <label>Management approval threshold (₹)</label>
      <input type="number" value={value} onChange={(e) => setValue(e.target.value)} />
      <button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} disabled={busy} onClick={submit}>Save</button>
      {saved && <span style={{ color: 'var(--green)', fontSize: 12, marginLeft: 10 }}>Saved</span>}
      {error && <div className="error-box" style={{ marginTop: 10 }}>{error}</div>}
    </div>
  );
}
