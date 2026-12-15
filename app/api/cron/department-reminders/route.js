import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { processDepartmentReminders } from '@/lib/telegram/client';

export async function GET(request) {
  return handleCron(request);
}

export async function POST(request) {
  return handleCron(request);
}

async function handleCron(request) {
  // Authorize the cron caller. Vercel Cron sends the secret as a bearer token;
  // it is no longer read from the query string, where it would land in access
  // logs and referrers. If something outside Vercel still calls the old
  // ?secret= form, set CRON_ALLOW_QUERY_SECRET=true until it is updated.
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  }
  const authHeader = request.headers.get('authorization') || '';
  const headerSecret = request.headers.get('x-cron-secret') || '';
  const querySecret = new URL(request.url).searchParams.get('secret');
  const authorised =
    authHeader === `Bearer ${process.env.CRON_SECRET}` ||
    headerSecret === process.env.CRON_SECRET ||
    (process.env.CRON_ALLOW_QUERY_SECRET === 'true' && querySecret === process.env.CRON_SECRET);
  if (!authorised) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const db = await getDb();
    // Process across all organizations
    const result = await processDepartmentReminders(db, null);

    return NextResponse.json({
      message: 'Automatic department reminders sweep completed successfully.',
      ...result,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('[Department Reminders Cron Error]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
