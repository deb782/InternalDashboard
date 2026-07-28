import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { query } from '@/lib/db';
import { canEditInventory, canSeeProject } from '@/lib/permissions';

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || !canEditInventory(session.user)) {
    return NextResponse.json({ error: 'Only Admin can add inventory units.' }, { status: 403 });
  }
  const { projectId, unitNo, type, sizeSqft, saleValue } = await req.json();
  if (!projectId || !unitNo || !type) {
    return NextResponse.json({ error: 'Project, unit number and type are required.' }, { status: 400 });
  }
  if (!canSeeProject(session.user, projectId)) {
    return NextResponse.json({ error: 'You cannot add units to that project.' }, { status: 403 });
  }
  try {
    const { rows } = await query(
      `INSERT INTO units (project_id, unit_no, type, size_sqft, sale_value)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [projectId, unitNo.trim(), type.trim(), Number(sizeSqft) || 0, Number(saleValue) || 0]
    );
    return NextResponse.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return NextResponse.json({ error: `Unit number "${unitNo}" already exists in this project.` }, { status: 409 });
    }
    return NextResponse.json({ error: 'Could not create unit.' }, { status: 500 });
  }
}
