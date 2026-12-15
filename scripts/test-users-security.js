#!/usr/bin/env node
// Local verification for the Users tab and the security fixes.
//
// Runs against the mock JSON database (no DATABASE_URL set), so it never
// touches the real Supabase project:
//   MOCK_DB_FILE=/tmp/mockdb.json JWT_SECRET=test_secret npm start
//   node scripts/test-users-security.js
//
// Every account, organisation and record below is a fixture created by this
// file.

const fs = require('fs');
const bcrypt = require('bcryptjs');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const DB_FILE = process.env.MOCK_DB_FILE || '/tmp/mockdb.json';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL  ${name}${detail !== undefined ? ` -> ${JSON.stringify(detail)}` : ''}`);
  }
}

function readDb() {
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

async function api(path, { method = 'GET', token, orgId, body } = {}) {
  const res = await fetch(`${BASE}/api/${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(orgId ? { 'x-org-id': orgId } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-JSON body */ }
  return { status: res.status, body: json, text, headers: res.headers };
}

async function login(email, password) {
  return api('auth/login', { method: 'POST', body: { email, password } });
}

async function seed() {
  const hash = (pw) => bcrypt.hashSync(pw, 10);
  const now = new Date().toISOString();
  const db = {
    organisations: [
      { id: 'org-a', name: 'Alpha Test Org', createdBy: 'u-admin-a', createdAt: now },
      { id: 'org-b', name: 'Beta Test Org', createdBy: 'u-solo-b', createdAt: now },
    ],
    users: [
      { id: 'u-admin-a', email: 'admin.a@test.local', name: 'Aarti Admin', passwordHash: hash('AdminA!2345'), role: 'admin', active: true, createdAt: now, orgs: [{ orgId: 'org-a', role: 'admin' }] },
      { id: 'u-staff-a', email: 'staff.a@test.local', name: 'Sahil Staff', passwordHash: hash('StaffA!2345'), role: 'staff', active: true, createdAt: now, orgs: [{ orgId: 'org-a', role: 'staff' }] },
      { id: 'u-solo-b', email: 'solo.b@test.local', name: 'Bela Boss', passwordHash: hash('SoloB!2345'), role: 'admin', active: true, createdAt: now, orgs: [{ orgId: 'org-b', role: 'admin' }] },
      { id: 'u-shared', email: 'shared@test.local', name: 'Shreya Shared', passwordHash: hash('Shared!2345'), role: 'staff', active: true, createdAt: now, orgs: [{ orgId: 'org-a', role: 'staff' }, { orgId: 'org-b', role: 'staff' }] },
      { id: 'u-solo-a', email: 'solo.a@test.local', name: 'Sohan Solo', passwordHash: hash('SoloA!2345'), role: 'staff', active: true, createdAt: now, orgs: [{ orgId: 'org-a', role: 'staff' }] },
      { id: 'u-inactive', email: 'inactive@test.local', name: 'Ira Inactive', passwordHash: hash('Inactive!2345'), role: 'staff', active: false, createdAt: now, orgs: [{ orgId: 'org-a', role: 'staff' }] },
    ],
    clients: [
      { id: 'c-1', orgId: 'org-a', name: 'Alpha Client', createdAt: now },
      { id: 'c-2', orgId: 'org-b', name: 'Beta Client', createdAt: now },
    ],
    tasks: [
      { id: 't-1', orgId: 'org-a', title: 'GST filing', assignedTo: 'u-solo-a', assignees: ['u-solo-a'], status: 'Pending', createdAt: now },
      { id: 't-2', orgId: 'org-a', title: 'Audit note', assignedTo: 'u-solo-a', assignees: ['u-solo-a', 'u-staff-a'], status: 'Pending', createdAt: now },
      { id: 't-3', orgId: 'org-a', title: 'Discussion item', assignedTo: 'u-staff-a', assignees: ['u-staff-a'], discussionWith: 'u-solo-a', status: 'Pending', createdAt: now },
      { id: 't-4', orgId: 'org-b', title: 'Beta task', assignedTo: 'u-solo-b', assignees: ['u-solo-b'], status: 'Pending', createdAt: now },
    ],
    department_tasks: [
      { id: 'dt-1', orgId: 'org-a', title: 'Notice reply', assignedTo: 'u-solo-a', assignees: ['u-solo-a'], createdAt: now },
    ],
    leads: [
      { id: 'l-1', orgId: 'org-a', name: 'Lead One', assignedTo: 'u-solo-a', createdAt: now },
    ],
    appointments: [
      { id: 'a-1', orgId: 'org-a', title: 'Client visit', assignedUserIds: ['u-solo-a'], assignedUserNames: ['Sohan Solo'], createdAt: now },
    ],
    invoices: [], payments: [], quotations: [], compliances: [], settings: [], activity_logs: [], whatsapp_notifications: [], ledger_adjustments: [],
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  console.log(`Seeded ${DB_FILE}`);
}

async function main() {
  await seed();
  if (process.argv.includes('--seed-only')) return;

  // ---- security headers ----
  const home = await fetch(`${BASE}/`);
  check('X-Frame-Options is SAMEORIGIN', home.headers.get('x-frame-options') === 'SAMEORIGIN', home.headers.get('x-frame-options'));
  check('CSP frame-ancestors is self', (home.headers.get('content-security-policy') || '').includes("frame-ancestors 'self'"), home.headers.get('content-security-policy'));
  check('X-Content-Type-Options is nosniff', home.headers.get('x-content-type-options') === 'nosniff', home.headers.get('x-content-type-options'));
  check('no wildcard CORS header', home.headers.get('access-control-allow-origin') !== '*', home.headers.get('access-control-allow-origin'));

  // ---- sign in ----
  const adminA = await login('admin.a@test.local', 'AdminA!2345');
  check('admin of Alpha can sign in', adminA.status === 200 && !!adminA.body.token, adminA.status);
  const tokenA = adminA.body.token;
  const staffA = await login('staff.a@test.local', 'StaffA!2345');
  const tokenStaff = staffA.body.token;
  const soloB = await login('solo.b@test.local', 'SoloB!2345');
  const tokenB = soloB.body.token;

  // ---- users list ----
  const all = await api('users?scope=all', { token: tokenA, orgId: 'org-a' });
  check('admin sees every user', all.status === 200 && (all.body.users || []).length === 6, all.status);
  const adminRow = (all.body.users || []).find(u => u.id === 'u-admin-a') || {};
  check('self is flagged and cannot be removed', adminRow.isSelf === true && adminRow.canRemove === false, adminRow);
  const sharedRow = (all.body.users || []).find(u => u.id === 'u-shared') || {};
  check('shared user shows both organisations', (sharedRow.memberships || []).length === 2, sharedRow.memberships);
  check('admin only gets organisations they administer', (all.body.organisations || []).length === 1 && all.body.organisations[0].id === 'org-a', all.body.organisations);

  const staffAll = await api('users?scope=all', { token: tokenStaff, orgId: 'org-a' });
  check('staff cannot use the admin users view', staffAll.status === 403, staffAll.status);

  // ---- add users ----
  const added = await api('users', { method: 'POST', token: tokenA, orgId: 'org-a', body: { name: 'Nikhil New', email: 'nikhil@test.local', role: 'staff', orgId: 'org-a' } });
  check('admin adds a user without a password', added.status === 200 && typeof added.body.initialPassword === 'string' && added.body.initialPassword.length >= 12, added.body);
  const newLogin = await login('nikhil@test.local', added.body.initialPassword || 'x');
  check('the generated password works', newLogin.status === 200, newLogin.status);
  check('no default password123 account', (await login('nikhil@test.local', 'password123')).status === 401, 'password123 accepted');

  const crossAdd = await api('users', { method: 'POST', token: tokenA, orgId: 'org-a', body: { name: 'Outside', email: 'outside@test.local', orgId: 'org-b' } });
  check('admin cannot add a user to an organisation they do not administer', crossAdd.status === 403, crossAdd.status);

  // ---- cross tenant edits ----
  const crossPut = await api('users/u-solo-b', { method: 'PUT', token: tokenA, orgId: 'org-a', body: { password: 'TakenOver!2345' } });
  check('admin cannot re-password a user from another organisation', crossPut.status === 403, crossPut.status);
  check('that user can still sign in with the original password', (await login('solo.b@test.local', 'SoloB!2345')).status === 200);

  const crossPerms = await api('users/u-solo-b/permissions', { method: 'PUT', token: tokenA, orgId: 'org-a', body: { permissions: { backup: true } } });
  check('admin cannot change permissions of another organisation user', crossPerms.status === 403, crossPerms.status);

  const crossDelete = await api('users/u-solo-b', { method: 'DELETE', token: tokenA, orgId: 'org-a', body: { confirmEmail: 'solo.b@test.local' } });
  check('admin cannot delete a user from another organisation', crossDelete.status === 403 || crossDelete.status === 404, crossDelete.status);
  check('that user still exists', readDb().users.some(u => u.id === 'u-solo-b'));

  // escalation: give myself membership of an organisation I do not administer
  await api('users/u-admin-a', { method: 'PUT', token: tokenA, orgId: 'org-a', body: { allowedOrgIds: ['org-a', 'org-b'] } });
  const afterEscalation = readDb().users.find(u => u.id === 'u-admin-a');
  check('allowedOrgIds cannot grant an organisation the caller does not administer', (afterEscalation.orgs || []).every(o => o.orgId === 'org-a'), afterEscalation.orgs);

  // ---- removal preview and delete ----
  const selfDelete = await api('users/u-admin-a', { method: 'DELETE', token: tokenA, orgId: 'org-a', body: { confirmEmail: 'admin.a@test.local' } });
  check('admin cannot delete their own account', selfDelete.status === 400, selfDelete.status);

  const noConfirm = await api('users/u-solo-a', { method: 'DELETE', token: tokenA, orgId: 'org-a', body: {} });
  check('delete without the typed email is refused', noConfirm.status === 400, noConfirm.status);

  const wrongConfirm = await api('users/u-solo-a', { method: 'DELETE', token: tokenA, orgId: 'org-a', body: { confirmEmail: 'nope@test.local' } });
  check('delete with the wrong email is refused', wrongConfirm.status === 400, wrongConfirm.status);

  const previewSolo = await api('users/u-solo-a/removal-preview?orgId=org-a', { token: tokenA, orgId: 'org-a' });
  const pSolo = previewSolo.body.preview || {};
  check('preview says the account is deleted', pSolo.mode === 'account_deleted', pSolo.mode);
  check('preview counts tasks, dept tasks, leads and appointments', pSolo.counts && pSolo.counts.tasks === 3 && pSolo.counts.departmentTasks === 1 && pSolo.counts.leads === 1 && pSolo.counts.appointments === 1, pSolo.counts);

  const previewShared = await api('users/u-shared/removal-preview?orgId=org-a', { token: tokenA, orgId: 'org-a' });
  const pShared = previewShared.body.preview || {};
  check('preview keeps a shared account', pShared.mode === 'membership_removed' && (pShared.remainingOrgs || []).length === 1, pShared.mode);

  const del = await api('users/u-solo-a', { method: 'DELETE', token: tokenA, orgId: 'org-a', body: { confirmEmail: 'solo.a@test.local', reassignTo: 'u-staff-a' } });
  check('solo user is deleted', del.status === 200 && del.body.mode === 'account_deleted', del.body);
  const dbAfter = readDb();
  check('deleted user is gone', !dbAfter.users.some(u => u.id === 'u-solo-a'));
  check('their tasks were handed to the chosen colleague', dbAfter.tasks.filter(t => t.orgId === 'org-a').every(t => t.assignedTo !== 'u-solo-a' && !(t.assignees || []).includes('u-solo-a')), dbAfter.tasks);
  check('task 1 moved to the colleague', (dbAfter.tasks.find(t => t.id === 't-1') || {}).assignedTo === 'u-staff-a');
  check('discussion reference moved too', (dbAfter.tasks.find(t => t.id === 't-3') || {}).discussionWith === 'u-staff-a');
  check('their lead was handed over', (dbAfter.leads.find(l => l.id === 'l-1') || {}).assignedTo === 'u-staff-a');
  check('their department task was handed over', (dbAfter.department_tasks.find(t => t.id === 'dt-1') || {}).assignedTo === 'u-staff-a');
  check('their appointment was handed over', ((dbAfter.appointments.find(a => a.id === 'a-1') || {}).assignedUserIds || []).join(',') === 'u-staff-a');
  check('nothing in the other organisation changed', (dbAfter.tasks.find(t => t.id === 't-4') || {}).assignedTo === 'u-solo-b');

  const delShared = await api('users/u-shared', { method: 'DELETE', token: tokenA, orgId: 'org-a', body: { confirmEmail: 'shared@test.local' } });
  check('shared user keeps the account', delShared.status === 200 && delShared.body.mode === 'membership_removed', delShared.body);
  const sharedAfter = readDb().users.find(u => u.id === 'u-shared');
  check('shared user lost only the Alpha membership', (sharedAfter.orgs || []).length === 1 && sharedAfter.orgs[0].orgId === 'org-b', sharedAfter.orgs);
  check('shared user can still sign in', (await login('shared@test.local', 'Shared!2345')).status === 200);

  // ---- deactivation ----
  const deactivate = await api('users/u-staff-a', { method: 'PUT', token: tokenA, orgId: 'org-a', body: { active: false } });
  check('admin can deactivate a user', deactivate.status === 200, deactivate.status);
  check('deactivated user cannot sign in', (await login('staff.a@test.local', 'StaffA!2345')).status === 403, 'login allowed');
  const oldToken = await api('auth/me', { token: tokenStaff, orgId: 'org-a' });
  check('deactivated user keeps no access with an old token', oldToken.status === 401, oldToken.status);
  const selfDeactivate = await api('users/u-admin-a', { method: 'PUT', token: tokenA, orgId: 'org-a', body: { active: false } });
  check('admin cannot deactivate themselves', selfDeactivate.status === 400, selfDeactivate.status);

  // ---- mass assignment ----
  const moveClient = await api('clients/c-1', { method: 'PUT', token: tokenA, orgId: 'org-a', body: { name: 'Alpha Client Renamed', orgId: 'org-b' } });
  check('client update is accepted', moveClient.status === 200, moveClient.status);
  const movedClient = readDb().clients.find(c => c.id === 'c-1');
  check('a client cannot be moved into another organisation through the body', movedClient.orgId === 'org-a', movedClient.orgId);
  check('the rest of the update still applied', movedClient.name === 'Alpha Client Renamed', movedClient.name);

  // ---- sign-in throttle ----
  let lastStatus = 0;
  for (let i = 0; i < 22; i += 1) {
    const r = await login('throttle@test.local', `wrong-${i}`);
    lastStatus = r.status;
  }
  check('repeated failed sign-ins are throttled', lastStatus === 429, lastStatus);

  // ---- backup export ----
  const exportPlain = await api('backup/export', { token: tokenA, orgId: 'org-a' });
  const parsedPlain = JSON.parse(exportPlain.text);
  check('backup export leaves password hashes out by default', (parsedPlain.data.users || []).every(u => !u.passwordHash), (parsedPlain.data.users || [])[0]);
  const exportHashes = await api('backup/export?includePasswords=true', { token: tokenA, orgId: 'org-a' });
  const parsedHashes = JSON.parse(exportHashes.text);
  check('password hashes still available when explicitly requested', (parsedHashes.data.users || []).some(u => !!u.passwordHash));

  // ---- cron auth: header only ----
  const cronSecret = process.env.CRON_SECRET || 'test_cron';
  const cronQuery = await fetch(`${BASE}/api/cron/department-reminders?secret=${cronSecret}`);
  check('cron rejects the secret in the query string', cronQuery.status === 401, cronQuery.status);
  const cronBearer = await fetch(`${BASE}/api/cron/department-reminders`, { headers: { Authorization: `Bearer ${cronSecret}` } });
  check('cron accepts the bearer header', cronBearer.status === 200, cronBearer.status);
  const cronHeader = await fetch(`${BASE}/api/cron/department-reminders`, { headers: { 'x-cron-secret': cronSecret } });
  check('cron accepts the x-cron-secret header', cronHeader.status === 200, cronHeader.status);
  const cronNoAuth = await fetch(`${BASE}/api/cron/daily-whatsapp-roster`);
  check('cron refuses an unauthenticated call', cronNoAuth.status === 401, cronNoAuth.status);

  // ---- roster PDF link: single purpose, own key ----
  const jwt = require('jsonwebtoken');
  const jwtSecret = process.env.JWT_SECRET || 'test_secret';
  const rosterKey = `${jwtSecret}:roster-pdf-link`;

  const noToken = await fetch(`${BASE}/api/whatsapp/pdf-roster`);
  check('roster PDF needs a link token', noToken.status === 400, noToken.status);

  const loginTokenAsLink = await fetch(`${BASE}/api/whatsapp/pdf-roster?token=${tokenA}`);
  check('a login token cannot be used as a roster link', loginTokenAsLink.status === 401, loginTokenAsLink.status);

  const wrongKeyToken = jwt.sign({ userId: 'u-admin-a', date: '2026-12-15', scope: 'roster_pdf' }, jwtSecret, { expiresIn: '12h' });
  const wrongKey = await fetch(`${BASE}/api/whatsapp/pdf-roster?token=${wrongKeyToken}`);
  check('a roster-shaped token signed with the login key is refused', wrongKey.status === 401, wrongKey.status);

  const unscopedToken = jwt.sign({ userId: 'u-admin-a', date: '2026-12-15' }, rosterKey, { expiresIn: '12h' });
  const unscoped = await fetch(`${BASE}/api/whatsapp/pdf-roster?token=${unscopedToken}`);
  check('a token without the roster scope is refused', unscoped.status === 401, unscoped.status);

  const rosterToken = jwt.sign({ userId: 'u-admin-a', date: '2026-12-15', scope: 'roster_pdf' }, rosterKey, { expiresIn: '12h' });
  const rosterPdf = await fetch(`${BASE}/api/whatsapp/pdf-roster?token=${rosterToken}`);
  const pdfType = rosterPdf.headers.get('content-type') || '';
  check('a proper roster link serves the PDF', rosterPdf.status === 200 && pdfType.includes('application/pdf'), `${rosterPdf.status} ${pdfType}`);

  const rosterAsLogin = await api('users?scope=all', { token: rosterToken, orgId: 'org-a' });
  check('a roster link cannot be used as a session token', rosterAsLogin.status === 401, rosterAsLogin.status);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.log('Failed checks:');
    failures.forEach(f => console.log(`  - ${f}`));
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Test run failed:', err);
  process.exit(1);
});
