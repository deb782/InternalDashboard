import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import bcrypt from 'bcryptjs';
import { authOptions } from '@/lib/auth';
import { query } from '@/lib/db';
import { canManageUsers } from '@/lib/permissions';
import { generateTempPassword } from '@/lib/password';
import { ROLES } from '@/lib/constants';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !canManageUsers(session.user)) {
    return NextResponse.json({ error: 'Only Admin can view users.' }, { status: 403 });
  }
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.role, u.project_id, p.name AS project_name, u.active, u.created_at
     FROM users u LEFT JOIN projects p ON p.id = u.project_id ORDER BY u.created_at ASC`
  );
  return NextResponse.json(rows);
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || !canManageUsers(session.user)) {
    return NextResponse.json({ error: 'Only Admin can create users.' }, { status: 403 });
  }
  const { name, email, role, projectId } = await req.json();
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!name || !name.trim() || !cleanEmail || !ROLES.includes(role)) {
    return NextResponse.json({ error: 'Name, a valid email, and role are required.' }, { status: 400 });
  }
  if (role === 'Site Manager' && !projectId) {
    return NextResponse.json({ error: 'Site Manager accounts must be assigned to a project.' }, { status: 400 });
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 10);

  try {
    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, role, project_id, must_change_password)
       VALUES ($1, $2, $3, $4, $5, true) RETURNING id`,
      [name.trim(), cleanEmail, passwordHash, role, role === 'Site Manager' ? projectId : null]
    );
    return NextResponse.json({ id: rows[0].id, tempPassword });
  } catch (err) {
    if (err.code === '23505') {
      return NextResponse.json({ error: 'A user with that email already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Could not create user.' }, { status: 500 });
  }
}
