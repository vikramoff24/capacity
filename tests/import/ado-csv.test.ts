/** Azure DevOps CSV import (Task 9): an ADO query export → `ImportPreview`. */
import { describe, expect, it } from 'vitest';

import { DEFAULT_ADO_STATE_MAP, parseAdoCsv, type ParseAdoCsvOptions } from '@/import/ado-csv';
import { ImportFormatError, type ImportPreview } from '@/import/types';

const HEADER = [
  'ID',
  'Work Item Type',
  'Title',
  'State',
  'Assigned To',
  'Start Date',
  'Finish Date',
  'Remaining Work',
  'Original Estimate',
  'Iteration Path',
  'Parent',
];
type Row = Partial<Record<string, string>>;

const quote = (v: string): string => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const csv = (rows: Row[], header = HEADER): string =>
  [header, ...rows.map((r) => header.map((h) => r[h] ?? ''))].map((r) => r.map(quote).join(',')).join('\n');

const task = (patch: Row): Row => ({
  ID: '98324',
  'Work Item Type': 'Task',
  Title: 'Claims API',
  State: 'Active',
  'Assigned To': 'Yasir Khan <yasir@acme.test>',
  'Start Date': '2026-11-02',
  'Finish Date': '2026-11-06',
  ...patch,
});

const OPTS: ParseAdoCsvOptions = {
  timezone: 'Asia/Kolkata',
  effortUnit: 'hours',
  hoursPerDay: 8,
  stateMap: DEFAULT_ADO_STATE_MAP,
  people: [
    { name: 'Yasir', email: 'yasir@acme.test', adoIdentity: null },
    { name: 'Aditiya', email: null, adoIdentity: 'aditiya.r@acme.test' },
    { name: 'Shrey', email: null, adoIdentity: null },
  ],
};

const parse = (rows: Row[], opts: Partial<ParseAdoCsvOptions> = {}): ImportPreview =>
  parseAdoCsv(csv(rows), { ...OPTS, ...opts });
const codes = (p: ImportPreview) => p.problems.map((x) => x.code);
const only = (p: ImportPreview) => {
  expect(p.workItems).toHaveLength(1);
  return p.workItems[0]!;
};

describe('parseAdoCsv: dates', () => {
  it('converts UTC timestamps to the team-timezone calendar date (Review Focus 1)', () => {
    const item = only(
      parse([task({ 'Start Date': '2026-11-09T18:30:00Z', 'Finish Date': '2026-11-10T18:30:00Z' })]),
    );
    expect([item.start, item.end]).toEqual(['2026-11-10', '2026-11-11']);
  });

  it('reads offsets, zone-less timestamps as UTC, and plain dates as they are', () => {
    const p = parse([
      task({ ID: '1', 'Start Date': '2026-11-10T01:00:00+05:30', 'Finish Date': '2026-11-10 18:29:59' }),
      task({ ID: '2', 'Start Date': '2026-11-10', 'Finish Date': '2026-11-12' }),
    ]);
    expect(p.workItems.map((w) => [w.start, w.end])).toEqual([
      ['2026-11-10', '2026-11-10'],
      ['2026-11-10', '2026-11-12'],
    ]);
    expect(p.problems).toEqual([]);
  });

  it('puts an item with only one date in the backlog with bad_dates (Review Focus 2)', () => {
    const p = parse([task({ 'Finish Date': '' })]);
    expect([only(p).start, only(p).end]).toEqual([null, null]);
    expect(codes(p)).toEqual(['bad_dates']);
    expect(p.problems[0]).toMatchObject({ row: 2, sheet: 'Azure DevOps CSV', skipped: false });
    expect(p.allocations).toHaveLength(1);
  });

  it('flags end before start and unreadable dates as bad_dates', () => {
    const p = parse([
      task({ ID: '1', 'Start Date': '2026-11-10', 'Finish Date': '2026-11-09' }),
      task({ ID: '2', 'Start Date': 'next week' }),
      task({ ID: '3', 'Start Date': '2026-02-31' }),
      task({ ID: '4', 'Start Date': '2026-13-01T00:00:00Z' }),
      task({ ID: '5', 'Start Date': '2026-11-10T25:00:00Z' }),
    ]);
    expect(p.workItems.every((w) => w.start === null && w.end === null)).toBe(true);
    expect(codes(p)).toEqual(['bad_dates', 'bad_dates', 'bad_dates', 'bad_dates', 'bad_dates']);
  });

  it('keeps an undated item in the backlog with no_dates', () => {
    const p = parse([task({ 'Start Date': '', 'Finish Date': '' })]);
    expect([only(p).start, only(p).end]).toEqual([null, null]);
    expect(codes(p)).toEqual(['no_dates']);
  });
});

describe('parseAdoCsv: rows and fields', () => {
  it('skips rows that are not Tasks', () => {
    const p = parse([
      task({ ID: '1', 'Work Item Type': 'User Story' }),
      task({ ID: '2', 'Work Item Type': ' task ' }),
    ]);
    expect(p.workItems.map((w) => w.externalId)).toEqual(['2']);
    expect(p.problems).toEqual([]);
  });

  it('maps the item as an azure_devops work item keyed by its id', () => {
    const item = only(parse([task({ 'Remaining Work': '', 'Original Estimate': '' })]));
    expect(item).toEqual({
      key: 'id:98324',
      source: 'azure_devops',
      externalId: '98324',
      url: null,
      title: 'Claims API',
      type: 'Task',
      rawState: 'Active',
      stateCategory: 'in_progress',
      start: '2026-11-02',
      end: '2026-11-06',
      remainingDays: null,
      estimateDays: null,
      parentTitle: null,
      parentUrl: null,
      notes: null,
      sourceRow: 2,
    });
  });

  it('builds work item and parent links from the project URL, with the parent title when it is in the file', () => {
    const p = parse(
      [
        { ID: '500', 'Work Item Type': 'User Story', Title: 'Claims portal' },
        task({ ID: '1', Parent: '500' }),
        task({ ID: '2', Parent: '600' }),
        task({ ID: '3', Parent: 'not an id' }),
      ],
      { projectUrl: 'https://dev.azure.com/acme/claims/' },
    );
    expect(p.workItems.map((w) => [w.url, w.parentTitle, w.parentUrl])).toEqual([
      [
        'https://dev.azure.com/acme/claims/_workitems/edit/1',
        'Claims portal',
        'https://dev.azure.com/acme/claims/_workitems/edit/500',
      ],
      [
        'https://dev.azure.com/acme/claims/_workitems/edit/2',
        null,
        'https://dev.azure.com/acme/claims/_workitems/edit/600',
      ],
      ['https://dev.azure.com/acme/claims/_workitems/edit/3', null, null],
    ]);
  });

  it('keeps the parent title without a project URL', () => {
    const p = parse([
      { ID: '500', 'Work Item Type': 'User Story', Title: 'Claims portal' },
      task({ Parent: '500' }),
    ]);
    expect([only(p).parentTitle, only(p).parentUrl, only(p).url]).toEqual(['Claims portal', null, null]);
  });

  it('skips rows without an id or title, and later rows repeating an id', () => {
    const p = parse([task({ ID: '' }), task({ Title: ' ' }), task({}), task({ Title: 'Again' })]);
    expect(only(p).title).toBe('Claims API');
    expect(codes(p)).toEqual(['no_id', 'no_title', 'duplicate_item']);
    expect(p.problems.every((x) => x.skipped)).toBe(true);
  });
});

describe('parseAdoCsv: effort', () => {
  it('converts Remaining Work hours to days (16 h at 8 h/day = 2 days)', () => {
    const item = only(parse([task({ 'Remaining Work': '16', 'Original Estimate': '20' })]));
    expect([item.remainingDays, item.estimateDays]).toEqual([2, 2.5]);
  });

  it('rounds hours to day units', () => {
    const item = only(parse([task({ 'Remaining Work': '1' })], { hoursPerDay: 7.5 }));
    expect(item.remainingDays).toBe(0.13);
  });

  it('takes days as they are when the unit is days', () => {
    const item = only(parse([task({ 'Remaining Work': '1.5' })], { effortUnit: 'days' }));
    expect(item.remainingDays).toBe(1.5);
  });

  it('falls back to Original Estimate when Remaining Work is blank', () => {
    const item = only(parse([task({ 'Remaining Work': '', 'Original Estimate': '24' })]));
    expect([item.remainingDays, item.estimateDays]).toEqual([3, 3]);
  });

  it('ignores unreadable or negative effort', () => {
    const item = only(parse([task({ 'Remaining Work': 'lots', 'Original Estimate': '-4' })]));
    expect([item.remainingDays, item.estimateDays]).toEqual([null, null]);
  });
});

describe('parseAdoCsv: state', () => {
  it('maps raw states through the state map, ignoring case and spaces', () => {
    const p = parse([
      task({ ID: '1', State: 'New' }),
      task({ ID: '2', State: ' resolved ' }),
      task({ ID: '3', State: 'Closed' }),
      task({ ID: '4', State: 'Removed' }),
    ]);
    expect(p.workItems.map((w) => [w.rawState, w.stateCategory])).toEqual([
      ['New', 'not_started'],
      ['resolved', 'done'],
      ['Closed', 'done'],
      ['Removed', 'removed'],
    ]);
  });

  it('counts an unknown or blank state as in progress and reports it', () => {
    const p = parse([task({ ID: '1', State: 'Blocked' }), task({ ID: '2', State: '' })]);
    expect(p.workItems.map((w) => w.stateCategory)).toEqual(['in_progress', 'in_progress']);
    expect(codes(p)).toEqual(['unknown_status', 'unknown_status']);
    expect(p.problems[0]?.message).toContain('Blocked');
  });

  it('uses an organisation-specific state map', () => {
    const item = only(parse([task({ State: 'Blocked' })], { stateMap: { Blocked: 'not_started' } }));
    expect(item.stateCategory).toBe('not_started');
  });
});

describe('parseAdoCsv: Assigned To', () => {
  const assigned = (who: string, opts: Partial<ParseAdoCsvOptions> = {}) =>
    parse([task({ 'Assigned To': who })], opts);

  it('matches by email first, whatever the display name', () => {
    const p = assigned('Yasir K. <YASIR@acme.test>');
    expect(p.allocations).toEqual([
      { personKey: 'yasir', workItemKey: 'id:98324', pinnedPct: null, start: null, end: null, sourceRow: 2 },
    ]);
  });

  it('matches the email against the Azure DevOps identity', () => {
    expect(assigned('A. R. <aditiya.r@acme.test>').allocations.map((a) => a.personKey)).toEqual(['aditiya']);
  });

  it('falls back to the name, trimmed and case-insensitive (Review Focus 4)', () => {
    expect(assigned('  shrey  <shrey@other.test>').allocations.map((a) => a.personKey)).toEqual(['shrey']);
    expect(assigned('SHREY ').allocations.map((a) => a.personKey)).toEqual(['shrey']);
    expect(assigned('Shrey <>').allocations.map((a) => a.personKey)).toEqual(['shrey']);
  });

  it('keeps an unmatched assignee’s item unassigned and reports unknown_person', () => {
    const p = assigned('Ali Hassan <ali@acme.test>');
    expect(p.workItems).toHaveLength(1);
    expect(p.allocations).toEqual([]);
    expect(p.problems).toEqual([
      expect.objectContaining({
        code: 'unknown_person',
        skipped: true,
        message: expect.stringContaining('Ali Hassan'),
      }),
    ]);
  });

  it('leaves an unassigned task unassigned without a problem', () => {
    const p = assigned('');
    expect([p.allocations, p.problems]).toEqual([[], []]);
  });

  it('returns no people, leave or holidays', () => {
    const p = assigned('Yasir <yasir@acme.test>');
    expect([p.people, p.leaves, p.holidays]).toEqual([[], [], []]);
  });
});

describe('parseAdoCsv: file format', () => {
  it('handles a BOM, CRLF line ends, quoted fields and blank lines', () => {
    const text = `﻿${csv([task({ Title: 'Fix "claims", then\nretry' })]).replace(/\n(?!retry)/g, '\r\n')}\r\n\r\n`;
    const p = parseAdoCsv(text, OPTS);
    expect(only(p).title).toBe('Fix "claims", then retry'); // whitespace in titles is collapsed
    expect(only(p).end).toBe('2026-11-06');
  });

  it('accepts a file without the optional columns', () => {
    const header = ['ID', 'Work Item Type', 'Title', 'State', 'Assigned To', 'Start Date', 'Finish Date'];
    const item = only(parseAdoCsv(csv([task({})], header), OPTS));
    expect([item.remainingDays, item.parentTitle]).toEqual([null, null]);
  });

  it('throws a format error naming the missing columns', () => {
    const header = ['ID', 'Title', 'State', 'Assigned To', 'Start Date'];
    expect(() => parseAdoCsv(csv([], header), OPTS)).toThrow(ImportFormatError);
    expect(() => parseAdoCsv(csv([], header), OPTS)).toThrow(/Work Item Type, Finish Date/);
  });

  it('throws a format error for an empty file', () => {
    expect(() => parseAdoCsv('', OPTS)).toThrow(ImportFormatError);
  });
});
