import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { query } from '@/lib/db';
import Sidebar from '@/components/Sidebar';

export default async function DashboardLayout({ children }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');

  let projectName = null;
  if (session.user.projectId) {
    const { rows } = await query('SELECT name FROM projects WHERE id = $1', [session.user.projectId]);
    projectName = rows[0]?.name || null;
  }

  return (
    <div className="shell">
      <Sidebar user={{ ...session.user, projectName }} />
      <div className="main">{children}</div>
    </div>
  );
}
