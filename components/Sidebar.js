'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import LogoutButton from './LogoutButton';
import Logo from './Logo';

const NAV = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/inventory', label: 'Project Inventory' },
  { href: '/revenue', label: 'Revenue' },
  { href: '/expenses', label: 'Expenses & Approvals' },
  { href: '/stock', label: 'Stock Book' },
];

const ADMIN_NAV = [
  { href: '/admin/users', label: 'Manage Users' },
  { href: '/admin/import', label: 'Import Data' },
  { href: '/admin/settings', label: 'Settings' },
];

export default function Sidebar({ user }) {
  const pathname = usePathname();
  return (
    <div className="sidebar">
      <div className="brand">
        <Logo size={30} color="#fff" />
        <div>
          <div className="brand-word">Vacation Village</div>
          <small>Stakeholder Dashboard</small>
        </div>
      </div>
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className={`nav-item ${pathname === n.href ? 'active' : ''}`}>
          {n.label}
        </Link>
      ))}
      {user.role === 'Admin' && (
        <>
          <div style={{ margin: '10px 20px 4px', fontSize: 10.5, color: '#7c8aa0', textTransform: 'uppercase', letterSpacing: '.04em' }}>
            Admin
          </div>
          {ADMIN_NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`nav-item ${pathname === n.href ? 'active' : ''}`}>
              {n.label}
            </Link>
          ))}
        </>
      )}
      <div className="sidebar-footer">
        <div className="userbox">
          <b>{user.name}</b>
          {user.role}
          {user.projectId ? ` · ${user.projectName || 'assigned project'}` : ''}
        </div>
        <LogoutButton />
      </div>
    </div>
  );
}
