// One-shot integration test: boots an embedded Postgres, applies the schema,
// seeds test users, starts the built Next.js server, drives it over HTTP
// (real NextAuth cookie-based sign-in, no mocking), and asserts the core
// business flows behave correctly. Not part of the shipped app.
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const EmbeddedPostgres = require('embedded-postgres').default;
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const PG_PORT = 5544;
const APP_PORT = 3300;
const BASE = `http://localhost:${APP_PORT}`;
const DB_DIR = '/tmp/pg-int-test-data';

let failures = 0;
let passes = 0;
function assert(cond, label) {
  if (cond) { passes++; console.log(`  OK  ${label}`); }
  else { failures++; console.log(`FAIL  ${label}`); }
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function waitForServer(url, tries = 30) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return true;
    } catch (e) { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('Server did not become ready in time');
}

function extractCookies(res, jar) {
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const sc of setCookies) {
    const [pair] = sc.split(';');
    const idx = pair.indexOf('=');
    const name = pair.slice(0, idx);
    const value = pair.slice(idx + 1);
    jar[name] = value;
  }
}
function cookieHeader(jar) {
  return Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
}

async function signIn(email, password) {
  const jar = {};
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  extractCookies(csrfRes, jar);
  const { csrfToken } = await csrfRes.json();

  const body = new URLSearchParams({ csrfToken, email, password, json: 'true' });
  const loginRes = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: cookieHeader(jar),
    },
    body: body.toString(),
    redirect: 'manual',
  });
  extractCookies(loginRes, jar);
  const hasSession = Object.keys(jar).some((k) => k.includes('session-token'));
  return { jar, hasSession, status: loginRes.status };
}

async function authedFetch(jar, url, opts = {}) {
  const headers = { ...(opts.headers || {}), Cookie: cookieHeader(jar) };
  const res = await fetch(`${BASE}${url}`, { ...opts, headers, redirect: 'manual' });
  return res;
}

async function main() {
  console.log('--- starting embedded postgres ---');
  fs.rmSync(DB_DIR, { recursive: true, force: true });
  const pg = new EmbeddedPostgres({
    databaseDir: DB_DIR,
    user: 'testuser',
    password: 'testpass',
    port: PG_PORT,
    persistent: false,
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('stakeholder_dashboard');

  const pool = new Pool({ connectionString: `postgresql://testuser:testpass@localhost:${PG_PORT}/stakeholder_dashboard` });
  const schema = fs.readFileSync(path.join(__dirname, '..', 'sql', 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('schema applied');

  // Seed users directly (mirrors scripts/seed.js + a few extra roles for testing).
  const projRes = await pool.query(
    `INSERT INTO projects (name, location) VALUES ('Green Valley Residency', 'Pune') RETURNING id`
  );
  const projectId = projRes.rows[0].id;

  async function makeUser(name, email, password, role, projId, mustChange) {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, project_id, must_change_password)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [name, email, hash, role, projId, mustChange]
    );
    return rows[0].id;
  }

  await makeUser('Admin User', 'admin@test.com', 'AdminPass123!', 'Admin', null, true);
  await makeUser('Kiran Bhatt', 'accounts@test.com', 'AccPass123!', 'Accounts', null, false);
  await makeUser('S. Ramanathan', 'mgmt@test.com', 'MgmtPass123!', 'Management', null, false);
  await makeUser('Deepak S', 'site@test.com', 'SitePass123!', 'Site Manager', projectId, false);
  console.log('test users created');

  console.log('--- starting next server ---');
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'node_modules', '.bin', 'next'), 'start', '-p', String(APP_PORT)], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      DATABASE_URL: `postgresql://testuser:testpass@localhost:${PG_PORT}/stakeholder_dashboard`,
      NEXTAUTH_SECRET: 'test-secret-not-for-production',
      NEXTAUTH_URL: BASE,
      PORT: String(APP_PORT),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  child.stdout.on('data', (d) => { serverLog += d.toString(); });
  child.stderr.on('data', (d) => { serverLog += d.toString(); });

  try {
    await waitForServer(`${BASE}/login`);
    console.log('server is up');

    // --- Admin: forced password change flow ---
    const adminLogin1 = await signIn('admin@test.com', 'AdminPass123!');
    assert(adminLogin1.hasSession, 'Admin can sign in with seeded password');

    const dashResp = await authedFetch(adminLogin1.jar, '/dashboard');
    assert(
      dashResp.status >= 300 && dashResp.status < 400 && (dashResp.headers.get('location') || '').includes('/change-password'),
      'Admin with mustChangePassword is redirected to /change-password'
    );

    const changeRes = await authedFetch(adminLogin1.jar, '/api/users/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: 'AdminPass123!', newPassword: 'NewAdminPass456!' }),
    });
    assert(changeRes.status === 200, 'Password change API succeeds with correct current password');
    const { rows: flagRows } = await pool.query('SELECT must_change_password FROM users WHERE email = $1', ['admin@test.com']);
    assert(flagRows[0].must_change_password === false, 'must_change_password flag cleared in DB after change');

    const adminLogin2 = await signIn('admin@test.com', 'NewAdminPass456!');
    assert(adminLogin2.hasSession, 'Admin can sign in with new password');
    const dashResp2 = await authedFetch(adminLogin2.jar, '/dashboard');
    assert(dashResp2.status === 200, 'Admin reaches /dashboard after password change (no more forced redirect)');

    const admin = adminLogin2.jar;

    // --- Accounts / Management / Site Manager logins ---
    const accLogin = await signIn('accounts@test.com', 'AccPass123!');
    assert(accLogin.hasSession, 'Accounts user can sign in');
    const acc = accLogin.jar;

    const mgmtLogin = await signIn('mgmt@test.com', 'MgmtPass123!');
    assert(mgmtLogin.hasSession, 'Management user can sign in');
    const mgmt = mgmtLogin.jar;

    const siteLogin = await signIn('site@test.com', 'SitePass123!');
    assert(siteLogin.hasSession, 'Site Manager user can sign in');
    const site = siteLogin.jar;

    // --- Inventory: only Admin can add/sell units ---
    const addUnitAsSite = await authedFetch(site, '/api/units', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, unitNo: 'X1', type: '2BHK', sizeSqft: 900, saleValue: 5000000 }),
    });
    assert(addUnitAsSite.status === 403, 'Site Manager cannot add inventory units (403)');

    const addUnitAsAdmin = await authedFetch(admin, '/api/units', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, unitNo: 'A101', type: '2BHK', sizeSqft: 950, saleValue: 5500000 }),
    });
    const unitData = await addUnitAsAdmin.json();
    assert(addUnitAsAdmin.status === 200 && unitData.id, 'Admin can add a unit');
    const unitId = unitData.id;

    const sellAsAdmin = await authedFetch(admin, `/api/units/${unitId}/sell`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ buyer: 'Rohan Mehta', saleValue: 5500000, saleDate: '2026-01-10' }),
    });
    assert(sellAsAdmin.status === 200, 'Admin can mark the unit sold');

    const { rows: invRows } = await pool.query('SELECT status, buyer FROM units WHERE id = $1', [unitId]);
    assert(invRows[0].status === 'Sold' && invRows[0].buyer === 'Rohan Mehta', 'Unit status/buyer persisted correctly');

    // --- Revenue: only Admin/Accounts can record payments ---
    const payAsSite = await authedFetch(site, `/api/units/${unitId}/payment`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 1000000, date: '2026-02-01' }),
    });
    assert(payAsSite.status === 403, 'Site Manager cannot record payments (403)');

    const payAsAcc = await authedFetch(acc, `/api/units/${unitId}/payment`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 2000000, date: '2026-02-01', note: 'first installment' }),
    });
    assert(payAsAcc.status === 200, 'Accounts can record a payment');
    const { rows: recvRows } = await pool.query('SELECT received FROM units WHERE id = $1', [unitId]);
    assert(Number(recvRows[0].received) === 2000000, 'Received amount updated correctly (2,000,000)');

    // --- Expenses: 2-stage approval threshold logic ---
    const smallExp = await authedFetch(site, '/api/expenses', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, category: 'Site Utilities', description: 'Diesel', amount: 40000 }),
    });
    const smallExpData = await smallExp.json();
    assert(smallExp.status === 200, 'Site Manager can raise a small expense');

    const bigExp = await authedFetch(site, '/api/expenses', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, category: 'Equipment Rental', description: 'Tower crane rental', amount: 900000 }),
    });
    const bigExpData = await bigExp.json();
    assert(bigExp.status === 200, 'Site Manager can raise a large expense');

    const mgmtApproveTooEarly = await authedFetch(mgmt, `/api/expenses/${smallExpData.id}/approve`, { method: 'POST' });
    assert(mgmtApproveTooEarly.status === 400, 'Management cannot approve before Accounts stage-1 approval');

    const accApproveSmall = await authedFetch(acc, `/api/expenses/${smallExpData.id}/approve`, { method: 'POST' });
    const accApproveSmallData = await accApproveSmall.json();
    assert(accApproveSmall.status === 200 && accApproveSmallData.status === 'Approved', 'Small expense fully approved after Accounts stage-1 (below threshold)');

    const accApproveBig = await authedFetch(acc, `/api/expenses/${bigExpData.id}/approve`, { method: 'POST' });
    const accApproveBigData = await accApproveBig.json();
    assert(accApproveBig.status === 200 && accApproveBigData.status === 'Pending Management', 'Large expense moves to Pending Management after stage-1 (above threshold)');

    const accApproveBigAgain = await authedFetch(acc, `/api/expenses/${bigExpData.id}/approve`, { method: 'POST' });
    assert(accApproveBigAgain.status === 400, 'Accounts cannot approve a second time at Pending Management stage');

    const mgmtApproveBig = await authedFetch(mgmt, `/api/expenses/${bigExpData.id}/approve`, { method: 'POST' });
    const mgmtApproveBigData = await mgmtApproveBig.json();
    assert(mgmtApproveBig.status === 200 && mgmtApproveBigData.status === 'Approved', 'Management gives final approval on large expense');

    // Rejection flow
    const rejExp = await authedFetch(site, '/api/expenses', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, category: 'Professional Fees', description: 'Consultant fee', amount: 50000 }),
    });
    const rejExpData = await rejExp.json();
    const rejectRes = await authedFetch(acc, `/api/expenses/${rejExpData.id}/reject`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ remarks: 'missing invoice' }),
    });
    assert(rejectRes.status === 200, 'Accounts can reject an expense with a reason');
    const { rows: expRows } = await pool.query('SELECT status FROM expenses WHERE id = $1', [rejExpData.id]);
    assert(expRows[0].status === 'Rejected', 'Rejected expense status persisted');

    // --- Stock book ---
    const addStockAsSite = await authedFetch(site, '/api/stock', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, name: 'Cement', uom: 'Bags', opening: 500 }),
    });
    const stockData = await addStockAsSite.json();
    assert(addStockAsSite.status === 200, 'Site Manager can add a stock item for their own project');

    const entryRes = await authedFetch(site, `/api/stock/${stockData.id}/entry`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'Inward', qty: 200, note: 'delivery' }),
    });
    assert(entryRes.status === 200, 'Site Manager can add a stock inward entry');

    const outwardRes = await authedFetch(site, `/api/stock/${stockData.id}/entry`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'Outward', qty: 150, note: 'issued to site' }),
    });
    assert(outwardRes.status === 200, 'Site Manager can add a stock outward entry');

    const { rows: entryRows } = await pool.query(
      `SELECT entry_type, qty FROM stock_entries WHERE stock_item_id = $1 ORDER BY created_at ASC`,
      [stockData.id]
    );
    const inward = entryRows.filter((e) => e.entry_type === 'Inward').reduce((s, e) => s + Number(e.qty), 0);
    const outward = entryRows.filter((e) => e.entry_type === 'Outward').reduce((s, e) => s + Number(e.qty), 0);
    const closing = 500 + inward - outward;
    assert(closing === 550, `Stock closing balance computed correctly (500 + 200 - 150 = 550, got ${closing})`);

    // --- Excel import ---
    // (Built inline here instead of importing lib/importExcel.js, since that
    // file uses the "@/" Next.js path alias which plain `require()` can't
    // resolve outside the Next.js build. The app itself never has this issue.)
    const XLSX = require('xlsx');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([
      { Name: 'Test Import Project', Location: 'Chennai' },
    ]), 'Projects');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([
      { 'Project Name': 'Test Import Project', 'Unit No': 'T101', Type: '1BHK', 'Size (sqft)': 600, 'Sale Value': 3000000, Status: 'Available' },
    ]), 'Units');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([
      { 'Project Name': 'Test Import Project', 'Item Name': 'Steel', UOM: 'Tons', 'Opening Stock': 20 },
    ]), 'StockItems');
    const templateBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const form = new FormData();
    form.append('file', new Blob([templateBuffer]), 'template.xlsx');
    const importRes = await authedFetch(admin, '/api/import', { method: 'POST', body: form });
    const importData = await importRes.json();
    assert(importRes.status === 200, 'Excel import endpoint accepts the generated template');
    assert(importData.unitsCreated >= 1, `Import created units from template (created ${importData.unitsCreated})`);
    assert(importData.stockItemsCreated >= 1 || importData.stockItemsSkipped >= 1, 'Import processed stock items sheet');

    const importAsSite = await authedFetch(site, '/api/import', { method: 'POST', body: form });
    assert(importAsSite.status === 403, 'Site Manager cannot use the import endpoint (403)');

    // --- Cross-project isolation for Site Manager ---
    const otherProjRes = await pool.query(`INSERT INTO projects (name) VALUES ('Sunrise Business Towers') RETURNING id`);
    const otherProjectId = otherProjRes.rows[0].id;
    const crossExp = await authedFetch(site, '/api/expenses', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: otherProjectId, category: 'Admin & Overheads', description: 'x', amount: 1000 }),
    });
    assert(crossExp.status === 403, 'Site Manager cannot raise expenses for a project they are not assigned to');

    // --- Delete project: permissions, impact preview, blocked-when-assigned, cascade ---
    const delAsSite = await authedFetch(site, `/api/projects/${otherProjectId}`, { method: 'DELETE' });
    assert(delAsSite.status === 403, 'Site Manager cannot delete projects (403)');

    const delAsAcc = await authedFetch(acc, `/api/projects/${otherProjectId}`, { method: 'DELETE' });
    assert(delAsAcc.status === 403, 'Accounts cannot delete projects (403)');

    // Blocked: the main `projectId` project still has the Site Manager assigned to it.
    const impactRes = await authedFetch(admin, `/api/projects/${projectId}`);
    const impactData = await impactRes.json();
    assert(impactRes.status === 200 && impactData.assignedUsers.length === 1, 'Impact preview reports the assigned Site Manager');

    const delBlocked = await authedFetch(admin, `/api/projects/${projectId}`, { method: 'DELETE' });
    assert(delBlocked.status === 409, 'Admin cannot delete a project that still has a user assigned to it');

    // otherProjectId has no units/expenses/stock/users - safe to delete, and
    // exercises the cascade path (create a unit/expense/stock item on it first).
    const otherUnit = await authedFetch(admin, '/api/units', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: otherProjectId, unitNo: 'B1', type: 'Shop', sizeSqft: 400, saleValue: 2000000 }),
    });
    const otherUnitData = await otherUnit.json();
    const otherStock = await authedFetch(admin, '/api/stock', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: otherProjectId, name: 'Bricks', uom: 'Nos', opening: 1000 }),
    });
    const otherStockData = await otherStock.json();

    const impactRes2 = await authedFetch(admin, `/api/projects/${otherProjectId}`);
    const impactData2 = await impactRes2.json();
    assert(impactData2.units === 1 && impactData2.stockItems === 1, 'Impact preview counts units/stock items correctly before delete');

    const delOk = await authedFetch(admin, `/api/projects/${otherProjectId}`, { method: 'DELETE' });
    assert(delOk.status === 200, 'Admin can delete a project with no users assigned');

    const { rows: unitAfterDelete } = await pool.query('SELECT id FROM units WHERE id = $1', [otherUnitData.id]);
    const { rows: stockAfterDelete } = await pool.query('SELECT id FROM stock_items WHERE id = $1', [otherStockData.id]);
    const { rows: projectAfterDelete } = await pool.query('SELECT id FROM projects WHERE id = $1', [otherProjectId]);
    assert(unitAfterDelete.length === 0, 'Cascade delete removed the unit under the deleted project');
    assert(stockAfterDelete.length === 0, 'Cascade delete removed the stock item under the deleted project');
    assert(projectAfterDelete.length === 0, 'Project row itself is gone');

    // --- Hardening: Site Manager whose project gets deleted must see nothing ---
    // Reassign the Site Manager to a fresh throwaway project, then delete it
    // out from under them (ON DELETE SET NULL fires), and confirm they fall
    // back to zero rows everywhere instead of leaking all projects' data.
    const throwawayProj = await pool.query(`INSERT INTO projects (name) VALUES ('Throwaway') RETURNING id`);
    const throwawayId = throwawayProj.rows[0].id;
    await pool.query('UPDATE users SET project_id = $1 WHERE email = $2', [throwawayId, 'site@test.com']);
    await pool.query('DELETE FROM projects WHERE id = $1', [throwawayId]); // project_id -> NULL via ON DELETE SET NULL

    const { rows: siteUserRow } = await pool.query('SELECT project_id FROM users WHERE email = $1', ['site@test.com']);
    assert(siteUserRow[0].project_id === null, 'Site Manager project_id became NULL after their project was deleted');

    // Site Manager's session JWT still has the old projectId cached (JWT
    // sessions don't re-read the DB per request), so sign in fresh to pick
    // up the now-null projectId, then confirm inventory/expenses/stock are
    // empty rather than showing every project's data.
    const siteLogin2 = await signIn('site@test.com', 'SitePass123!');
    const site2 = siteLogin2.jar;
    const invAsOrphanSite = await authedFetch(site2, '/inventory');
    assert(invAsOrphanSite.status === 200, 'Orphaned Site Manager can still load the inventory page (no crash)');
    const invHtml = await invAsOrphanSite.text();
    assert(invHtml.includes('No project assigned'), 'Orphaned Site Manager sees "No project assigned" instead of a project list');
    const addUnitAsOrphan = await authedFetch(site2, '/api/units', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, unitNo: 'HACK1', type: '1BHK', sizeSqft: 100, saleValue: 100 }),
    });
    assert(addUnitAsOrphan.status === 403, 'Orphaned Site Manager still cannot act on the original project (no accidental access)');

    console.log(`\n${passes} passed, ${failures} failed`);
    if (failures > 0) {
      console.log('\n--- server log tail (for debugging) ---');
      console.log(serverLog.split('\n').slice(-60).join('\n'));
    }
  } finally {
    child.kill('SIGKILL');
    await pool.end();
    await pg.stop();
  }

  process.exit(failures > 0 ? 1 : 0);
}

main().catch(async (err) => {
  console.error('TEST SCRIPT ERROR:', err);
  process.exit(1);
});
