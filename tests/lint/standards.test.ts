import { ESLint } from 'eslint';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');
const LINT_TIMEOUT_MS = 60_000;
const MAX_COMPONENT_LINES = 300;

let eslint: ESLint;

/** Lints in-memory source as if it lived at `virtualPath` (no fixture files on disk). */
async function ruleIds(code: string, virtualPath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: resolve(ROOT, virtualPath) });
  return (result?.messages ?? []).map((message) => message.ruleId ?? message.message);
}

const component = (body: string) => `export function Card() {\n  return ${body};\n}\n`;

describe('code standards lint', () => {
  beforeAll(() => {
    // Virtual files are not on disk, so the type-aware parser can't load them: turn type information off here.
    eslint = new ESLint({
      cwd: ROOT,
      overrideConfig: {
        languageOptions: { parserOptions: { projectService: false, project: null } },
        // Both need the linted file on disk (import/no-cycle follows imports from it).
        rules: { '@typescript-eslint/switch-exhaustiveness-check': 'off', 'import/no-cycle': 'off' },
      },
    });
  });

  it(
    'rejects a PascalCase file name',
    async () => {
      const ids = await ruleIds(component('null'), 'src/features/people/components/UserCard.tsx');
      expect(ids).toContain('check-file/filename-naming-convention');
    },
    LINT_TIMEOUT_MS,
  );

  it(
    'rejects a PascalCase folder name',
    async () => {
      const ids = await ruleIds('export const PEOPLE = 1;\n', 'src/features/People/index.ts');
      expect(ids).toContain('check-file/folder-naming-convention');
    },
    LINT_TIMEOUT_MS,
  );

  it(
    'accepts kebab-case names',
    async () => {
      const ids = await ruleIds(component('null'), 'src/features/people/components/user-card.tsx');
      expect(ids).toEqual([]);
    },
    LINT_TIMEOUT_MS,
  );

  it(
    'rejects a component longer than 300 lines',
    async () => {
      const lines = Array.from(
        { length: MAX_COMPONENT_LINES + 1 },
        (_, i) => `export const LINE_${i} = ${i};`,
      );
      const ids = await ruleIds(`${lines.join('\n')}\n`, 'src/features/people/components/big-card.tsx');
      expect(ids).toContain('max-lines');
    },
    LINT_TIMEOUT_MS,
  );

  it(
    'rejects an inline style with a normal CSS property',
    async () => {
      const ids = await ruleIds(component("<div style={{ color: 'red' }} />"), 'src/components/bars.tsx');
      expect(ids).toContain('local/style-custom-props-only');
    },
    LINT_TIMEOUT_MS,
  );

  it(
    'allows an inline style that only sets CSS custom properties',
    async () => {
      const ids = await ruleIds(component("<div style={{ '--h': '40%' }} />"), 'src/components/bars.tsx');
      expect(ids).not.toContain('local/style-custom-props-only');
    },
    LINT_TIMEOUT_MS,
  );

  it(
    'forbids importing the token crypto outside the integrations and the settings actions',
    async () => {
      const code = "import { decryptToken } from '@/integrations/crypto';\nexport const d = decryptToken;\n";
      expect(await ruleIds(code, 'src/features/overview/api/load.ts')).toContain('no-restricted-imports');
      expect(await ruleIds(code, 'src/engine/load-x.ts')).toContain('no-restricted-imports');
      expect(await ruleIds(code, 'src/integrations/azure-devops/sync.ts')).not.toContain(
        'no-restricted-imports',
      );
      expect(await ruleIds(code, 'src/features/settings/actions/x-actions.ts')).not.toContain(
        'no-restricted-imports',
      );
    },
    LINT_TIMEOUT_MS,
  );
});
