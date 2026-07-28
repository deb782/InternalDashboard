import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { query } from '@/lib/db';
import { isAdmin } from '@/lib/permissions';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  const { rows } = await query('SELECT id, name, location FROM projects ORDER BY name ASC');
  return NextResponse.json(rows);
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || !isAdmin(session.user)) {
    return NextResponse.json({ error: 'Only Admin can create projects.' }, { status: 403 });
  }
  const { name, location } = await req.json();
  if (!name || !name.trim()) {
    return NextResponse.json({ error: 'Project name is required.' }, { status: 400 });
  }
  const { rows } = await query(
    'INSERT INTO projects (name, location) VALUES ($1, $2) RETURNING id, name, location',
    [name.trim(), (location || '').trim() || null]
  );
  return NextResponse.json(rows[0]);
}
