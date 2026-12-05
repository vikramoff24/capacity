/** Resources sheet → people. Names are matched trimmed and case-insensitively (Review Focus 4). */
import type { Scalar } from './cells';
import { scalarText } from './cells';
import { collapseSpaces, matchKey } from './normalise';
import { problemLog } from './problems';
import type { SheetRow } from './sheet';
import type { ImportProblem, NewPerson } from './types';

export const RESOURCES = {
  sheet: 'Resources',
  name: 'Developer Name',
  role: 'Role / Skill',
  team: 'Team',
  active: 'Active (Yes/No)',
} as const;
export const RESOURCES_REQUIRED = [RESOURCES.name];

const YES = new Set(['yes', 'y', 'true', '1', 'active']);
const NO = new Set(['no', 'n', 'false', '0', 'inactive']);
const SKILL_SEPARATORS = /[,/]/;

/** Splits `"Role / Skill"` on commas and slashes, trims/collapses whitespace, and dedupes case-insensitively. */
function parseSkills(raw: string | null): string[] {
  if (raw === null) return [];
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const part of raw.split(SKILL_SEPARATORS)) {
    const clean = collapseSpaces(part);
    if (clean === '') continue;
    const key = matchKey(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    skills.push(clean);
  }
  return skills;
}

type ActiveFlag = { active: boolean; problem: string | null };

/** Active (Yes/No): empty or unrecognised means active, with a warning. */
function readActive(value: Scalar, name: string): ActiveFlag {
  if (typeof value === 'boolean') return { active: value, problem: null };
  const text = scalarText(value);
  if (text === null) return { active: true, problem: `${name} has no Active flag; imported as active.` };
  if (YES.has(text.toLowerCase())) return { active: true, problem: null };
  if (NO.has(text.toLowerCase())) return { active: false, problem: null };
  return { active: true, problem: `${name}'s Active flag "${text}" is not Yes or No; imported as active.` };
}

export function parseResources(rows: SheetRow[]): { people: NewPerson[]; problems: ImportProblem[] } {
  const log = problemLog(RESOURCES.sheet);
  const seen = new Map<string, NewPerson>();
  for (const r of rows) {
    const name = r.text(RESOURCES.name);
    if (name === null) {
      log.skip(r.row, 'unknown_person', 'This row has no developer name; it is skipped.');
      continue;
    }
    const key = matchKey(name);
    const first = seen.get(key);
    if (first) {
      log.skip(
        r.row,
        'duplicate_person',
        `${name} is already listed in row ${first.sourceRow}; this row is skipped.`,
      );
      continue;
    }
    const role = r.text(RESOURCES.role);
    if (role === null) log.warn(r.row, 'missing_role', `${name} has no role; imported without one.`);
    const skills = parseSkills(role);
    const flag = readActive(r.value(RESOURCES.active), name);
    if (flag.problem !== null) log.warn(r.row, 'not_active_flag', flag.problem);
    seen.set(key, {
      key,
      name,
      role,
      skills,
      team: r.text(RESOURCES.team),
      active: flag.active,
      sourceRow: r.row,
    });
  }
  return { people: [...seen.values()], problems: log.problems };
}
