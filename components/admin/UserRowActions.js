'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UserRowActions({ userId, active }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [tempPassword, setTempPassword] = useState(null);

  async function resetPassword() {
    if (!confirm('Reset this user\'s password? They will need to set a new one on next login.')) return;
    setBusy(true);
    const res = await fetch(`/api/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset-password' }),
    });
    const data = await res.json();
    setBusy(false);
    if (res.ok) setTempPassword(data.tempPassword);
  }

  async function toggleActive() {
    setBusy(true);
    await fetch(`/api/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle-active' }),
    });
    setBusy(false);
    router.refresh();
  }

  if (tempPassword) {
    return <span style={{ fontSize: 11.5 }}>New password: <strong>{tempPassword}</strong></span>;
  }

  return (
    <div className="actions-cell">
      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={resetPassword}>Reset Password</button>
      <button className={`btn btn-sm ${active ? 'btn-reject' : 'btn-approve'}`} disabled={busy} onClick={toggleActive}>
        {active ? 'Deactivate' : 'Activate'}
      </button>
    </div>
  );
}
