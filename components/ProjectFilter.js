'use client';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';

export default function ProjectFilter({ projects, currentProjectId, currentProjectName }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (currentProjectName) {
    // Site Manager: fixed to their own project, not selectable.
    return <span className="muted" style={{ fontSize: 12.5 }}>{currentProjectName}</span>;
  }

  function onChange(e) {
    const params = new URLSearchParams(searchParams.toString());
    if (e.target.value === 'all') params.delete('project');
    else params.set('project', e.target.value);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <select value={currentProjectId || 'all'} onChange={onChange}>
      <option value="all">All Projects</option>
      {projects.map((p) => (
        <option key={p.id} value={p.id}>{p.name}</option>
      ))}
    </select>
  );
}
