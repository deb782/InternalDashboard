import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { withTransaction } from '@/lib/db';
import { canRaiseExpense, canSeeProject } from '@/lib/permissions';

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || !canRaiseExpense(session.user)) {
    return NextResponse.json({ error: 'You are not allowed to raise expenses.' }, { status: 403 });
  }
  const { projectId, category, description, amount } = await req.json();
  const amt = Number(amount);
  if (!projectId || !category || !description || !description.trim() || !amt || amt <= 0) {
    return NextResponse.json({ error: 'Project, category, description and a valid amount are required.' }, { status: 400 });
  }
  if (!canSeeProject(session.user, projectId)) {
    return NextResponse.json({ error: 'You cannot raise expenses for that project.' }, { status: 403 });
  }

  const expenseId = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO expenses (project_id, category, description, amount, raised_by, status)
       VALUES ($1, $2, $3, $4, $5, 'Pending Accounts') RETURNING id`,
      [projectId, category, description.trim(), amt, session.user.id]
    );
    const id = rows[0].id;
    await client.query(
      `INSERT INTO expense_logs (expense_id, by_user, by_role, action, remarks)
       VALUES ($1, $2, $3, 'Raised', 'Submitted for approval')`,
      [id, session.user.id, session.user.role]
    );
    return id;
  });

  return NextResponse.json({ ok: true, id: expenseId });
}
