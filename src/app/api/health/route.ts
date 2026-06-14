import { NextResponse } from 'next/server';

// Always run dynamically so we read env vars at request time, never cached.
export const dynamic = 'force-dynamic';

export async function GET() {
  const url = process.env.DATABASE_URL || '';
  return NextResponse.json({
    dbConfigured: Boolean(url),
    dbUrlLength: url.length,
    dbHost: url ? url.replace(/^.*@/, '').split('/')[0] : null,
    nodeEnv: process.env.NODE_ENV ?? null,
    vercelEnv: process.env.VERCEL_ENV ?? null,
  });
}
