'use client';
import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';

export default function ImportForm() {
  const router = useRouter();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);

  async function submit(e) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) { setError('Choose a file first.'); return; }
    setBusy(true);
    setError('');
    setSummary(null);
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/import', { method: 'POST', body: formData });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Import failed.'); return; }
    setSummary(data);
    if (fileRef.current) fileRef.current.value = '';
    router.refresh();
  }

  return (
    <div>
      <form onSubmit={submit} className="toolbar" style={{ marginBottom: 0 }}>
        <input type="file" ref={fileRef} accept=".xlsx,.xls" />
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          {busy ? 'Importing…' : 'Upload & Import'}
        </button>
        <a href="/api/import/template" className="btn btn-ghost btn-sm">Download Template</a>
      </form>
      {error && <div className="error-box" style={{ marginTop: 12 }}>{error}</div>}
      {summary && (
        <div className="panel" style={{ marginTop: 14, background: 'var(--grey-bg)' }}>
          <h3>Import Summary</h3>
          <table>
            <tbody>
              <tr><td>Projects created</td><td>{summary.projectsCreated}</td></tr>
              <tr><td>Projects already existing</td><td>{summary.projectsExisting}</td></tr>
              <tr><td>Units created</td><td>{summary.unitsCreated}</td></tr>
              <tr><td>Units skipped (already existed)</td><td>{summary.unitsSkipped}</td></tr>
              <tr><td>Stock items created</td><td>{summary.stockItemsCreated}</td></tr>
              <tr><td>Stock items skipped (already existed)</td><td>{summary.stockItemsSkipped}</td></tr>
            </tbody>
          </table>
          {summary.errors.length > 0 && (
            <>
              <h3 style={{ marginTop: 16 }}>Row Errors ({summary.errors.length})</h3>
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Sheet</th><th>Row</th><th>Message</th></tr></thead>
                  <tbody>
                    {summary.errors.map((e, i) => (
                      <tr key={i}><td>{e.sheet}</td><td>{e.row}</td><td>{e.message}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
