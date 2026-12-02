import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { isAuthorised } from '@/server/snapshot-job';

interface VercelConfig {
  crons: { path: string; schedule: string }[];
}

const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;
const routeFile = (path: string) => `src/app${path}/route.ts`;

describe('vercel.json crons', () => {
  it('schedule the nightly snapshot after midnight Asia/Kolkata and the sync every 5 minutes', () => {
    expect(config.crons).toEqual([
      // 19:00 UTC = 00:30 IST; even with Hobby's hour-wide jitter it stays after midnight, so "yesterday" is right.
      { path: '/api/cron/snapshot', schedule: '0 19 * * *' },
      { path: '/api/cron/azure-devops-sync', schedule: '*/5 * * * *' },
    ]);
  });

  it.each(config.crons.map((cron) => cron.path))('%s is a route that answers GET (what Vercel Cron sends)', (path) => {
    expect(existsSync(routeFile(path))).toBe(true);
    expect(readFileSync(routeFile(path), 'utf8')).toMatch(/export (const GET\b|async function GET\()/);
  });

  it('accepts the header Vercel Cron sends: Authorization: Bearer $CRON_SECRET', () => {
    const secret = 'a-cron-secret-of-32-characters!!';
    const vercelCron = new Request('https://app.example/api/cron/snapshot', {
      headers: { authorization: `Bearer ${secret}`, 'user-agent': 'vercel-cron/1.0' },
    });
    expect(isAuthorised(vercelCron, secret)).toBe(true);
    expect(isAuthorised(new Request('https://app.example/api/cron/snapshot'), secret)).toBe(false);
  });
});
