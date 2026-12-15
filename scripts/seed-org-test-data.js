// Seeds a throwaway JSON database (MOCK_DB_FILE) with two test organisations so
// the organisation delete flow can be exercised without touching real data.
// Usage: MOCK_DB_FILE=/tmp/crm-test-db.json node scripts/seed-org-test-data.js
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const file = process.env.MOCK_DB_FILE || '/tmp/crm-test-db.json';

const ORG_A = 'org-test-alpha';
const ORG_B = 'org-test-bravo';
const now = new Date().toISOString();

async function main() {
  const pw = await bcrypt.hash('test1234', 10);
  const users = [
    {
      id: 'user-admin', email: 'admin@test.local', passwordHash: pw, name: 'Test Admin',
      active: true, role: 'admin', createdAt: now,
      orgs: [{ orgId: ORG_A, role: 'admin' }, { orgId: ORG_B, role: 'admin' }],
      permissions: {},
    },
    {
      id: 'user-solo', email: 'solo@test.local', passwordHash: pw, name: 'Solo Staff',
      active: true, role: 'staff', createdAt: now,
      orgs: [{ orgId: ORG_A, role: 'staff' }], permissions: {},
    },
    {
      id: 'user-shared', email: 'shared@test.local', passwordHash: pw, name: 'Shared Staff',
      active: true, role: 'staff', createdAt: now,
      orgs: [{ orgId: ORG_A, role: 'manager' }, { orgId: ORG_B, role: 'staff' }], permissions: {},
    },
    {
      id: 'user-bravo', email: 'bravo@test.local', passwordHash: pw, name: 'Bravo Staff',
      active: true, role: 'staff', createdAt: now,
      orgs: [{ orgId: ORG_B, role: 'staff' }], permissions: {},
    },
  ];

  const organisations = [
    { id: ORG_A, name: 'Alpha Test Org', createdBy: 'user-admin', createdAt: '2026-11-01T09:00:00.000Z' },
    { id: ORG_B, name: 'Bravo Test Org', createdBy: 'user-admin', createdAt: '2026-11-20T09:00:00.000Z' },
  ];

  function records(collection, orgId, count) {
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push({ id: `${collection}-${orgId}-${i}`, orgId, name: `${collection} ${i}`, status: 'Pending', createdAt: now });
    }
    return out;
  }

  const db = {
    users,
    organisations,
    clients: [...records('client', ORG_A, 7), ...records('client', ORG_B, 4)],
    invoices: [...records('invoice', ORG_A, 12), ...records('invoice', ORG_B, 3)],
    quotations: [...records('quotation', ORG_A, 3), ...records('quotation', ORG_B, 1)],
    payments: [...records('payment', ORG_A, 9), ...records('payment', ORG_B, 2)],
    leads: [...records('lead', ORG_A, 5), ...records('lead', ORG_B, 2)],
    tasks: [...records('task', ORG_A, 15), ...records('task', ORG_B, 5)],
    department_tasks: [...records('dept', ORG_A, 4), ...records('dept', ORG_B, 1)],
    appointments: [...records('appt', ORG_A, 2), ...records('appt', ORG_B, 1)],
    ledger_adjustments: [...records('adj', ORG_A, 1)],
    compliances: [...records('comp', ORG_A, 6), ...records('comp', ORG_B, 2)],
    settings: [{ id: `settings-${ORG_A}`, orgId: ORG_A }, { id: `settings-${ORG_B}`, orgId: ORG_B }],
    whatsapp_notifications: [...records('wa', ORG_A, 3)],
    activity_logs: [...records('log', ORG_A, 8), ...records('log', ORG_B, 2)],
  };

  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(db, null, 2));
  console.log('seeded', file);
  console.log('org A:', ORG_A, 'records:', Object.fromEntries(Object.entries(db).map(([k, v]) => [k, Array.isArray(v) ? v.filter(x => x.orgId === ORG_A).length : '-'])));
}

main();
