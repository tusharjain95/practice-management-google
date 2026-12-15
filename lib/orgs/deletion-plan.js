// Planning helpers for deleting an organisation safely.
//
// Two things must be true before an organisation can be removed:
//   1. The caller is an admin of that organisation (checked by the API route).
//   2. Everyone affected has been counted first, so the person confirming sees
//      exactly what disappears and what survives.
//
// Users who belong to the organisation *and* to another one keep their account:
// only the membership is removed. Users whose only organisation is this one are
// deleted with it. The caller is never deleted.

// Every collection that stores records belonging to a single organisation.
// [collection name, human label] so the confirmation dialog can show a
// readable breakdown.
export const ORG_SCOPED_COLLECTIONS = [
  ['clients', 'Clients'],
  ['leads', 'Leads'],
  ['tasks', 'Tasks'],
  ['department_tasks', 'Department tasks'],
  ['appointments', 'Appointments'],
  ['invoices', 'Invoices'],
  ['quotations', 'Quotations'],
  ['payments', 'Payments'],
  ['ledger_adjustments', 'Ledger adjustments'],
  ['compliances', 'Compliance records'],
  ['brandings', 'Branding profiles'],
  ['settings', 'Settings'],
  ['whatsapp_notifications', 'WhatsApp notification logs'],
  ['activity_logs', 'Activity log entries'],
];

function membershipsOf(user) {
  return Array.isArray(user && user.orgs) ? user.orgs.filter(Boolean) : [];
}

// Pure: decide, for every member of `orgId`, whether the account survives.
export function planMembershipChanges(users, orgId, callerId) {
  const usersToDelete = [];
  const usersToUpdate = [];

  for (const user of users || []) {
    const memberships = membershipsOf(user);
    const remainingOrgs = memberships.filter((m) => m.orgId !== orgId);
    const membershipHere = memberships.find((m) => m.orgId === orgId) || {};
    const summary = {
      id: user.id,
      name: user.name || user.email || 'Unnamed user',
      email: user.email || '',
      role: membershipHere.role || 'staff',
      remainingOrgs,
      remainingOrgCount: remainingOrgs.length,
      isCaller: user.id === callerId,
    };

    if (remainingOrgs.length === 0 && !summary.isCaller) {
      usersToDelete.push(summary);
    } else {
      usersToUpdate.push(summary);
    }
  }

  return { usersToDelete, usersToUpdate };
}

// Reads the database and returns everything the preview and the delete need.
// `callerId` is the user performing the deletion: they are never deleted.
export async function computeOrgDeletionPlan(db, orgId, callerId) {
  const org = await db.collection('organisations').findOne({ id: orgId });
  if (!org) return null;

  const users = await db
    .collection('users')
    .find({ 'orgs.orgId': orgId })
    .project({ passwordHash: 0, _id: 0 })
    .toArray();

  const { usersToDelete, usersToUpdate } = planMembershipChanges(users, orgId, callerId);

  const records = [];
  for (const [collection, label] of ORG_SCOPED_COLLECTIONS) {
    let count = 0;
    try {
      count = await db.collection(collection).countDocuments({ orgId });
    } catch (err) {
      count = 0;
    }
    records.push({ collection, label, count });
  }

  const caller = users.find((u) => u.id === callerId) || null;
  const callerMemberships = membershipsOf(caller);
  const callerHere = callerMemberships.find((m) => m.orgId === orgId) || null;
  const callerRemaining = callerMemberships.filter((m) => m.orgId !== orgId);

  return {
    org: { id: org.id, name: org.name, createdAt: org.createdAt, createdBy: org.createdBy },
    callerRole: callerHere ? callerHere.role : null,
    callerIsMember: !!callerHere,
    callerRemainingOrgIds: callerRemaining.map((m) => m.orgId),
    usersToDelete,
    usersToUpdate,
    records,
    totals: {
      usersDeleted: usersToDelete.length,
      usersKept: usersToUpdate.length,
      records: records.reduce((sum, r) => sum + r.count, 0),
      byCollection: records.reduce((acc, r) => {
        acc[r.collection] = r.count;
        return acc;
      }, {}),
    },
  };
}
