import { describe, expect, it } from 'vitest';

import { DEFAULT_END_FIELD, DEFAULT_START_FIELD } from '@/db/schema';
import { mapWorkItem, type MapWorkItemContext } from '@/integrations/azure-devops/map-work-item';
import type { AdoWorkItem } from '@/integrations/azure-devops/types';
import { DEFAULT_STATE_MAP } from '@/lib/domain';

const ORG_URL = 'https://dev.azure.com/mock-org';
const PROJECT_URL = `${ORG_URL}/Vidal%20International`;

const ctx: MapWorkItemContext = {
  timezone: 'Asia/Kolkata',
  effortUnit: 'hours',
  hoursPerDay: 8,
  startField: DEFAULT_START_FIELD,
  endField: DEFAULT_END_FIELD,
  stateMap: DEFAULT_STATE_MAP,
  people: [
    { name: 'Yasir', email: 'yasir@example.com', adoIdentity: null },
    { name: 'Aditiya', email: null, adoIdentity: 'aditiya.k@example.com' },
  ],
  organizationUrl: ORG_URL,
  parentTitles: new Map([[555, 'Travel certificate story']]),
};

const item = (fields: Record<string, unknown>, id = 98324): AdoWorkItem => ({
  id,
  rev: 3,
  url: null,
  fields: {
    'System.Id': id,
    'System.TeamProject': 'Vidal International',
    'System.WorkItemType': 'Task',
    'System.Title': 'New travel certificate in MVHI receipt',
    'System.State': 'Active',
    'Microsoft.VSTS.Scheduling.StartDate': '2026-11-09T18:30:00Z',
    'Custom.EndDate': '2026-11-10T18:30:00Z',
    ...fields,
  },
});

const NO_DATES = {
  'Microsoft.VSTS.Scheduling.StartDate': undefined,
  'Custom.EndDate': undefined,
};

describe('mapWorkItem', () => {
  it('turns UTC timestamps into team-timezone dates (2026-11-10T18:30:00Z is 11 Nov in Asia/Kolkata)', () => {
    const { workItem, problems } = mapWorkItem(item({}), ctx);
    expect(workItem).toMatchObject({
      key: 'id:98324',
      source: 'azure_devops',
      externalId: '98324',
      url: `${PROJECT_URL}/_workitems/edit/98324`,
      title: 'New travel certificate in MVHI receipt',
      type: 'Task',
      rawState: 'Active',
      stateCategory: 'in_progress',
      start: '2026-11-10',
      end: '2026-11-11',
      notes: null,
      sourceRow: 98324,
    });
    expect(problems).toEqual([]);
  });

  it('reads the start and end from the connection’s own fields', () => {
    const custom = { ...ctx, startField: 'Custom.PlannedStart', endField: 'Custom.PlannedEnd' };
    const { workItem } = mapWorkItem(
      item({ 'Custom.PlannedStart': '2026-11-17T18:30:00Z', 'Custom.PlannedEnd': '2026-11-18T18:30:00Z' }),
      custom,
    );
    expect(workItem).toMatchObject({ start: '2026-11-18', end: '2026-11-19' });
  });

  it('turns Remaining Work hours into days, and falls back to Original Estimate', () => {
    expect(mapWorkItem(item({ 'Microsoft.VSTS.Scheduling.RemainingWork': 16 }), ctx).workItem).toMatchObject({
      remainingDays: 2,
    });
    const estimated = mapWorkItem(item({ 'Microsoft.VSTS.Scheduling.OriginalEstimate': 12 }), ctx).workItem;
    expect(estimated?.remainingDays).toBe(1.5);
    const inDays = mapWorkItem(item({ 'Microsoft.VSTS.Scheduling.RemainingWork': 2 }), {
      ...ctx,
      effortUnit: 'days',
    });
    expect(inDays.workItem?.remainingDays).toBe(2);
  });

  it('never sends an estimate and ignores StoryPoints: the app owns estimates', () => {
    const { workItem } = mapWorkItem(item({ 'Microsoft.VSTS.Scheduling.OriginalEstimate': 24 }), ctx);
    expect(workItem?.estimateDays).toBeNull();
    const storyPointOnly = mapWorkItem(item({ 'Microsoft.VSTS.Scheduling.StoryPoints': 5 }), ctx);
    expect(storyPointOnly.workItem?.remainingDays).toBeNull();
    expect(storyPointOnly.workItem?.estimateDays).toBeNull();
  });

  it('syncs an undated open Task to Backlog with null dates and skips undated done/removed Tasks', () => {
    const undated = mapWorkItem(
      item({
        ...NO_DATES,
        'System.State': 'Active',
        'System.AssignedTo': { displayName: 'Yasir', uniqueName: 'yasir@example.com' },
        'System.IterationPath': 'Vidal International\\Sprint 24',
      }),
      ctx,
    );
    expect(undated.workItem).toMatchObject({
      externalId: '98324',
      start: null,
      end: null,
      stateCategory: 'in_progress',
    });
    expect(undated.allocation).toMatchObject({ personKey: 'yasir', workItemKey: 'id:98324' });
    expect(undated.problems).toMatchObject([{ code: 'no_dates', row: 98324, skipped: false }]);

    const closedUndated = mapWorkItem(item({ ...NO_DATES, 'System.State': 'Closed' }), ctx);
    expect(closedUndated.workItem).toBeNull();
    expect(closedUndated.allocation).toBeNull();
    expect(closedUndated.problems).toMatchObject([{ code: 'no_dates', row: 98324, skipped: true }]);
  });

  it('skips a Task with only one date, an unreadable date, or an end before its start', () => {
    const one = mapWorkItem(item({ 'Custom.EndDate': undefined }), ctx);
    expect(one.workItem).toBeNull();
    expect(one.problems).toMatchObject([{ code: 'bad_dates', skipped: true }]);
    const backwards = mapWorkItem(
      item({ 'Microsoft.VSTS.Scheduling.StartDate': '2026-11-12T18:30:00Z' }),
      ctx,
    );
    expect(backwards.workItem).toBeNull();
    expect(backwards.problems).toMatchObject([{ code: 'bad_dates', skipped: true }]);
    const unreadable = mapWorkItem(item({ 'Microsoft.VSTS.Scheduling.StartDate': 42 }), ctx);
    expect(unreadable.workItem).toBeNull();
    expect(unreadable.problems).toMatchObject([{ code: 'bad_dates', skipped: true }]);
  });

  it('maps Assigned To by uniqueName (email) first, then by display name', () => {
    const byEmail = mapWorkItem(
      item({ 'System.AssignedTo': { displayName: 'Yasir Khan', uniqueName: 'YASIR@example.com' } }),
      ctx,
    );
    expect(byEmail.allocation).toMatchObject({
      personKey: 'yasir',
      workItemKey: 'id:98324',
      pinnedPct: null,
      start: null,
      end: null,
    });
    const byIdentity = mapWorkItem(
      item({ 'System.AssignedTo': { displayName: 'A K', uniqueName: 'aditiya.k@example.com' } }),
      ctx,
    );
    expect(byIdentity.allocation?.personKey).toBe('aditiya');
    const byName = mapWorkItem(item({ 'System.AssignedTo': { displayName: ' aditiya ' } }), ctx);
    expect(byName.allocation?.personKey).toBe('aditiya');
    const asText = mapWorkItem(item({ 'System.AssignedTo': 'Yasir <someone@else.test>' }), ctx);
    expect(asText.allocation?.personKey).toBe('yasir');
  });

  it('keeps an unknown or missing assignee unassigned, flagging only the unknown one', () => {
    const unknown = mapWorkItem(
      item({ 'System.AssignedTo': { displayName: 'Meera', uniqueName: 'meera@example.com' } }),
      ctx,
    );
    expect(unknown.allocation).toBeNull();
    expect(unknown.problems).toMatchObject([
      { code: 'unknown_person', skipped: true, sheet: 'Azure DevOps' },
    ]);
    const nobody = mapWorkItem(item({}), ctx);
    expect(nobody.allocation).toBeNull();
    expect(nobody.problems).toEqual([]);
  });

  it('maps an unknown state to in progress with a problem', () => {
    const { workItem, problems } = mapWorkItem(item({ 'System.State': 'In Review' }), ctx);
    expect(workItem).toMatchObject({ rawState: 'In Review', stateCategory: 'in_progress' });
    expect(problems).toMatchObject([{ code: 'unknown_status', skipped: false }]);
    expect(mapWorkItem(item({ 'System.State': 'closed' }), ctx).workItem?.stateCategory).toBe('done');
  });

  it('takes the parent’s title and link from System.Parent', () => {
    expect(mapWorkItem(item({ 'System.Parent': 555 }), ctx).workItem).toMatchObject({
      parentTitle: 'Travel certificate story',
      parentUrl: `${PROJECT_URL}/_workitems/edit/555`,
    });
    expect(mapWorkItem(item({ 'System.Parent': 777 }), ctx).workItem).toMatchObject({
      parentTitle: null,
      parentUrl: `${PROJECT_URL}/_workitems/edit/777`,
    });
    expect(mapWorkItem(item({}), ctx).workItem).toMatchObject({ parentTitle: null, parentUrl: null });
    expect(
      mapWorkItem(item({ 'System.TeamProject': undefined, 'System.Parent': 555 }), ctx).workItem,
    ).toMatchObject({
      url: `${ORG_URL}/_workitems/edit/98324`,
      parentUrl: `${ORG_URL}/_workitems/edit/555`,
    });
  });

  it('names an untitled Task by its id, with a problem', () => {
    const { workItem, problems } = mapWorkItem(item({ 'System.Title': '   ' }, 4242), ctx);
    expect(workItem?.title).toBe('Task 4242');
    expect(problems).toMatchObject([{ code: 'no_title', row: 4242, skipped: false }]);
  });
});
