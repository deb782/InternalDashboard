import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { query } from '@/lib/db';
import { canManageSettings } from '@/lib/permissions';

export async function PATCH(req) {
  const session = await getServerSession(authOptions);
  if (!session || !canManageSettings(session.user)) {
    return NextResponse.json({ error: 'Only Admin can change settings.' }, { status: 403 });
  }
  const { mgmtApprovalThreshold } = await req.json();
  const value = Number(mgmtApprovalThreshold);
  if (!value || value < 0) {
    return NextResponse.json({ error: 'Enter a valid threshold amount.' }, { status: 400 });
  }
  await query('UPDATE settings SET mgmt_approval_threshold = $1 WHERE id = 1', [value]);
  return NextResponse.json({ ok: true });
}
