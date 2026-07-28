'use client';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';

const OPTIONS = ['all', 'Pending Accounts', 'Pending Management', 'Approved', 'Rejected'];

export default function StatusFilter({ current }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onChange(e) {
    const params = new URLSearchParams(searchParams.toString());
    if (e.target.value === 'all') params.delete('status');
    else params.set('status', e.target.value);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <select value={current} onChange={onChange}>
      {OPTIONS.map((o) => <option key={o} value={o}>{o === 'all' ? 'All Statuses' : o}</option>)}
    </select>
  );
}
