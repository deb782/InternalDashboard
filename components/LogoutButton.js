'use client';
import { signOut } from 'next-auth/react';

export default function LogoutButton() {
  return (
    <button className="btn btn-ghost btn-block" onClick={() => signOut({ callbackUrl: '/login' })}>
      Log out
    </button>
  );
}
