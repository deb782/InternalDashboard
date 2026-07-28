import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { query } from '@/lib/db';
import { canEditStock, canSeeProject } from '@/lib/permissions';

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || !canEditStock(session.user)) {
    return NextResponse.json({ error: 'You are not allowed to add stock items.' }, { status: 403 });
  }
  const { projectId, name, uom, opening } = await req.json();
  if (!projectId || !name || !name.trim() || !uom || !uom.trim()) {
    return NextResponse.json({ error: 'Project, item name and unit of measure are required.' }, { status: 400 });
  }
  if (!canSeeProject(session.user, projectId)) {
    return NextResponse.json({ error: 'You cannot add stock items to that project.' }, { status: 403 });
  }
  try {
    const { rows } = await query(
      `INSERT INTO stock_items (project_id, name, uom, opening) VALUES ($1, $2, $3, $4) RETURNING id`,
      [projectId, name.trim(), uom.trim(), Number(opening) || 0]
    );
    return NextResponse.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return NextResponse.json({ error: `"${name}" already exists for this project.` }, { status: 409 });
    }
    return NextResponse.json({ error: 'Could not create stock item.' }, { status: 500 });
  }
}
