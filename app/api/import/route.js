import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { canImportData } from '@/lib/permissions';
import { importWorkbookBuffer } from '@/lib/importExcel';

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || !canImportData(session.user)) {
    return NextResponse.json({ error: 'Only Admin or Accounts can import data.' }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get('file');
  if (!file || typeof file === 'string') {
    return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: 'File is too large (max 8 MB).' }, { status: 400 });
  }
  const name = file.name || '';
  if (!name.toLowerCase().endsWith('.xlsx') && !name.toLowerCase().endsWith('.xls')) {
    return NextResponse.json({ error: 'Please upload an .xlsx or .xls file.' }, { status: 400 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const summary = await importWorkbookBuffer(buffer);
    return NextResponse.json(summary);
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Could not process the file.' }, { status: 400 });
  }
}
