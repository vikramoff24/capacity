import type { ItemHealth } from '@/engine/health';
import type { DayCell, LoadGrid } from '@/engine/load';
import type { EngineInput, ISODate, WorkItem } from '@/engine/types';
import { type TeamData, workItemMeta } from '@/lib/team-data';
import { assigneesOf, personName } from '@/lib/team-insights';

import type { AttentionEntry } from '../types/overview-view';

const byEnd = (a: WorkItem, b: WorkItem): number => (a.end ?? '').localeCompare(b.end ?? '');

interface Overload {
  days: ISODate[];
  /** Highest load ÷ available on those days (2 = 200%). */
  peak: number;
}

const ratioOf = (cell: DayCell): number => (cell.available > 0 ? cell.load / cell.available : 0);

/** Overloaded days from today on, per person, in person order. */
function overloadDays(input: EngineInput, grid: LoadGrid): Map<string, Overload> {
  const result = new Map<string, Overload>();
  for (const person of input.people.filter((p) => p.active)) {
    const cells = [...(grid.get(person.id) ?? new Map<ISODate, DayCell>())].filter(
      ([d, cell]) => d >= input.today && cell.overloaded,
    );
    if (cells.length === 0) continue;
    result.set(person.id, {
      days: cells.map(([d]) => d),
      peak: Math.max(...cells.map(([, cell]) => ratioOf(cell))),
    });
  }
  return result;
}

interface Ctx {
  data: TeamData;
  health: Map<string, ItemHealth>;
  overloaded: Map<string, Overload>;
}

const itemFields = ({ data }: Ctx, item: WorkItem) => ({
  workItemId: item.id,
  externalId: workItemMeta(data, item.id).externalId,
  title: item.title,
  assignees: assigneesOf(data.input, item.id).map((id) => personName(data.input, id)),
});

/** An at-risk item only because its people are overloaded is covered by their overloaded entry. */
function coveredByOverload(ctx: Ctx, item: WorkItem, reasons: ItemHealth['reasons']): boolean {
  const onlyOverload = reasons.every((r) => r === 'overloaded_in_window');
  return onlyOverload && assigneesOf(ctx.data.input, item.id).every((id) => ctx.overloaded.has(id));
}

function itemsWith(ctx: Ctx, health: ItemHealth['health']): WorkItem[] {
  return ctx.data.input.workItems.filter((w) => ctx.health.get(w.id)?.health === health).sort(byEnd);
}

/**
 * "Needs attention" on the Overview, in order: overdue items (most overdue first), at-risk items, then
 * overloaded people. Each overloaded person is one entry; an item at risk only through that overload is
 * not listed again.
 */
export function needsAttention(data: TeamData, opts: { health: Map<string, ItemHealth>; grid: LoadGrid }) {
  const ctx: Ctx = { data, health: opts.health, overloaded: overloadDays(data.input, opts.grid) };
  const overdue: AttentionEntry[] = itemsWith(ctx, 'overdue').map((item) => ({
    kind: 'overdue',
    ...itemFields(ctx, item),
    end: item.end ?? data.input.today,
  }));
  const atRisk: AttentionEntry[] = itemsWith(ctx, 'at_risk').flatMap((item) => {
    const reasons = ctx.health.get(item.id)?.reasons ?? [];
    if (coveredByOverload(ctx, item, reasons)) return [];
    return [{ kind: 'at_risk' as const, ...itemFields(ctx, item), end: item.end, reasons }];
  });
  const people: AttentionEntry[] = [...ctx.overloaded].map(([personId, { days, peak }]) => ({
    kind: 'overloaded',
    personId,
    name: personName(data.input, personId),
    days,
    peak,
  }));
  return [...overdue, ...atRisk, ...people];
}
