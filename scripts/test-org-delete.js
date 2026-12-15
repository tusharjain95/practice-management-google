// End-to-end check of the organisation list + cascade delete endpoints.
// Runs against a local dev server using the throwaway JSON database.
const BASE = process.env.BASE_URL || 'http://localhost:3000/api';
const fs = require('fs');
const DB = process.env.MOCK_DB_FILE || '/tmp/crm-test-db.json';

let failures = 0;
function check(name, cond, extra) {
  if (cond) {
    console.log(`  PASS  ${name}`);
  } else {
    failures++;
    console.log(`  FAIL  ${name}${extra ? ' :: ' + JSON.stringify(extra) : ''}`);
  }
}

async function login(email, password = 'test1234') {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`login failed for ${email}: ${body.error}`);
  return body.token;
}

function api(token, orgId) {
  return async (path, opts = {}) => {
    const res = await fetch(`${BASE}/${path}`, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(orgId ? { 'x-org-id': orgId } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body };
  };
}

function readDb() {
  return JSON.parse(fs.readFileSync(DB, 'utf8'));
}

(async () => {
  const token = await login('admin@test.local');
  const call = api(token, 'org-test-alpha');

  console.log('\n1. Organisation list with counts');
  const list = await call('organisations?all=true&withStats=true');
  check('list returns 200', list.status === 200, list);
  const orgs = list.body.organisations || [];
  check('two organisations listed', orgs.length === 2, orgs.map(o => o.name));
  const alpha = orgs.find(o => o.id === 'org-test-alpha');
  check('alpha stats present', !!alpha && alpha.stats && alpha.stats.clients === 7 && alpha.stats.invoices === 12 && alpha.stats.members === 3, alpha && alpha.stats);
  check('alpha marked deletable by its admin', !!alpha && alpha.canDelete === true, alpha);
  check('active org reported', list.body.activeOrgId === 'org-test-alpha', list.body.activeOrgId);

  console.log('\n2. Deletion preview');
  const preview = await call('organisations/org-test-alpha/deletion-preview');
  check('preview returns 200', preview.status === 200, preview);
  const p = preview.body.preview || {};
  const by = (p.totals && p.totals.byCollection) || {};
  check('clients counted', by.clients === 7, by.clients);
  check('invoices counted', by.invoices === 12, by.invoices);
  check('tasks counted', by.tasks === 15, by.tasks);
  check('quotations counted', by.quotations === 3, by.quotations);
  check('payments counted', by.payments === 9, by.payments);
  check('leads counted', by.leads === 5, by.leads);
  check('department tasks counted', by.department_tasks === 4, by.department_tasks);
  check('compliance records counted', by.compliances === 6, by.compliances);
  check('solo user will be deleted', (p.usersToDelete || []).length === 1 && p.usersToDelete[0].id === 'user-solo', p.usersToDelete);
  check('shared user will be kept', (p.usersToUpdate || []).some(u => u.id === 'user-shared' && u.remainingOrgCount === 1), p.usersToUpdate);
  check('caller will be kept', (p.usersToUpdate || []).some(u => u.id === 'user-admin' && u.isCaller), p.usersToUpdate);

  console.log('\n3. Guards');
  const wrongName = await call('organisations/org-test-alpha', { method: 'DELETE', body: { confirmName: 'alpha test org' } });
  check('wrong name rejected', wrongName.status === 400, wrongName);
  const noName = await call('organisations/org-test-alpha', { method: 'DELETE', body: {} });
  check('missing name rejected', noName.status === 400, noName);
  const afterGuards = readDb();
  check('nothing deleted after rejected attempts', afterGuards.organisations.length === 2 && afterGuards.users.length === 4);

  const staffToken = await login('shared@test.local');
  const staffCall = api(staffToken, 'org-test-alpha');
  const staffDelete = await staffCall('organisations/org-test-alpha', { method: 'DELETE', body: { confirmName: 'Alpha Test Org' } });
  check('non-admin cannot delete', staffDelete.status === 403, staffDelete);
  const staffPreview = await staffCall('organisations/org-test-alpha/deletion-preview');
  check('non-admin cannot preview delete', staffPreview.status === 403, staffPreview);

  console.log('\n4. Delete with the exact name');
  const del = await call('organisations/org-test-alpha', { method: 'DELETE', body: { confirmName: 'Alpha Test Org' } });
  check('delete returns 200', del.status === 200, del);
  check('summary reports 1 user deleted', del.body.summary && del.body.summary.usersDeleted === 1, del.body.summary);
  check('summary reports 2 users kept', del.body.summary && del.body.summary.usersKept === 2, del.body.summary);
  check('survivor org returned', del.body.activeOrgId === 'org-test-bravo', del.body.activeOrgId);

  const after = readDb();
  check('organisation removed', !after.organisations.some(o => o.id === 'org-test-alpha'), after.organisations.map(o => o.id));
  check('solo user deleted', !after.users.some(u => u.id === 'user-solo'), after.users.map(u => u.id));
  check('shared user kept', after.users.some(u => u.id === 'user-shared'), after.users.map(u => u.id));
  const shared = after.users.find(u => u.id === 'user-shared');
  check('shared user lost only alpha membership', shared && shared.orgs.length === 1 && shared.orgs[0].orgId === 'org-test-bravo', shared && shared.orgs);
  const admin = after.users.find(u => u.id === 'user-admin');
  check('caller kept bravo membership', admin && admin.orgs.length === 1 && admin.orgs[0].orgId === 'org-test-bravo', admin && admin.orgs);
  check('unrelated user untouched', after.users.some(u => u.id === 'user-bravo'), after.users.map(u => u.id));

  const alphaRecords = (name) => (after[name] || []).filter(r => r.orgId === 'org-test-alpha').length;
  for (const coll of ['clients', 'invoices', 'quotations', 'payments', 'leads', 'tasks', 'department_tasks', 'appointments', 'ledger_adjustments', 'compliances', 'settings', 'whatsapp_notifications', 'activity_logs']) {
    check(`no ${coll} left for alpha`, alphaRecords(coll) === 0, alphaRecords(coll));
  }
  check('bravo clients untouched', (after.clients || []).filter(r => r.orgId === 'org-test-bravo').length === 4);
  check('bravo invoices untouched', (after.invoices || []).filter(r => r.orgId === 'org-test-bravo').length === 3);
  const deleteLog = (after.activity_logs || []).find(l => l.action === 'delete' && l.entity === 'organisation');
  check('audit entry written against surviving org', !!deleteLog && deleteLog.orgId === 'org-test-bravo', deleteLog);

  console.log('\n5. Repeat + edge cases');
  const again = await call('organisations/org-test-alpha', { method: 'DELETE', body: { confirmName: 'Alpha Test Org' } });
  check('second delete returns 404', again.status === 404, again);

  // Last-organisation guard: bravo staff cannot delete bravo because it is their only org.
  const bravoToken = await login('bravo@test.local');
  const bravoCall = api(bravoToken, 'org-test-bravo');
  const lastOrg = await bravoCall('organisations/org-test-bravo', { method: 'DELETE', body: { confirmName: 'Bravo Test Org' } });
  check('staff without admin role cannot delete', lastOrg.status === 403, lastOrg);

  const adminBravo = api(token, 'org-test-bravo');
  const adminLastOrg = await adminBravo('organisations/org-test-bravo', { method: 'DELETE', body: { confirmName: 'Bravo Test Org' } });
  const lastOrgMsg = adminLastOrg.body && adminLastOrg.body.error ? adminLastOrg.body.error : '';
  check('refuses to delete the only organisation of the caller', adminLastOrg.status === 400 && /only organisation/i.test(lastOrgMsg), adminLastOrg);

  console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : failures + ' CHECK(S) FAILED'}`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST ERROR', e); process.exit(2); });
