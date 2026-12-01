import { FlatCompat } from '@eslint/eslintrc';
import checkFile from 'eslint-plugin-check-file';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';

import styleCustomPropsOnly from './eslint/rules/style-custom-props-only.js';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const MAX_COMPONENT_LINES = 300;
const MAX_COMPLEXITY = 10;
const MAX_DEPTH = 3;
const MAX_PARAMS = 3;
const MAX_FUNCTION_LINES = 60;

const GENERATED_FILES = ['src/components/ui/**', '**/*.generated.ts'];
const TEST_FILES = ['tests/**', '**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}'];

/** jsx-a11y's recommended rules, every one an error (docs/react-coding-standards.md § 8). */
const a11yRulesAsErrors = Object.fromEntries(
  Object.entries(jsxA11y.flatConfigs.recommended.rules).map(([rule, setting]) => {
    if (setting === 'warn') return [rule, 'error'];
    if (Array.isArray(setting) && setting[0] === 'warn') return [rule, ['error', ...setting.slice(1)]];
    return [rule, setting];
  }),
);

const FEATURE_DEEP_IMPORT = {
  group: ['@/features/*/*'],
  message: 'Import another feature only through its index.ts (@/features/<name>).',
};
/** The plain token exists only in the integrations and the settings actions (engineering standards § 3). */
const TOKEN_CRYPTO_IMPORT = {
  group: ['@/integrations/crypto', '**/integrations/crypto'],
  message: 'Only src/integrations/** and the settings actions may encrypt or decrypt tokens.',
};
const TOKEN_CRYPTO_ALLOWED = ['src/integrations/**', 'src/features/settings/actions/**', ...TEST_FILES];
const ENGINE_FORBIDDEN_IMPORTS = {
  group: ['react', 'react/*', 'react-dom', 'next', 'next/*', '@/db', '@/db/*', '@/features', '@/features/*'],
  message: 'src/engine is pure: no React, Next.js, database or feature imports.',
};

/** Names a tool requires exactly (see docs/react-coding-standards.md, "File & Folder Naming"). */
const TOOL_MANDATED_NAMES = [
  '.github/pull_request_template.md',
  '**/README.md',
  '**/LICENSE',
  '**/CLAUDE.md',
  '**/SKILL.md',
  'drizzle/*.sql',
  'drizzle/meta/*.json',
  '.size-limit.mjs',
];

/** kebab-case; digits may lead a part (`2026-11-30-stage-1a.md`, `nov-2026.ts`). */
const KEBAB = '+([a-z0-9])*(-+([a-z0-9]))';
/** Folders: kebab-case, plus the dot-folders tools require. */
const FOLDER_CASE = `@(.claude|.github|.husky|${KEBAB})`;
/** Next.js app router segments with kebab-case names: [id], [...slug], [[...sign-in]], (app), @slot. */
const APP_ROUTER_CASE = `@(${KEBAB}|\\[${KEBAB}\\]|\\[...${KEBAB}\\]|\\[\\[...${KEBAB}\\]\\]|\\(${KEBAB}\\)|\\@${KEBAB})`;

export default tseslint.config(
  {
    ignores: [
      '.claude/worktrees/**',
      'node_modules/**',
      '.next/**',
      'out/**',
      'build/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
      '.husky/_/**',
      'pnpm-lock.yaml',
      ...TOOL_MANDATED_NAMES,
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    plugins: {
      'check-file': checkFile,
      'simple-import-sort': simpleImportSort,
      local: { rules: { 'style-custom-props-only': styleCustomPropsOnly } },
    },
  },
  {
    // Non-JS files: lint only their names (the processor hands ESLint an empty file).
    files: ['**/*.{md,json,css,yml,yaml,sql,html,sh}'],
    processor: 'check-file/eslint-processor-check-file',
  },
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': 'error',
      'check-file/filename-naming-convention': ['error', { '**/*': KEBAB }, { ignoreMiddleExtensions: true }],
      'check-file/folder-naming-convention': ['error', { '**/': FOLDER_CASE }],
      'local/style-custom-props-only': 'error',
      complexity: ['error', MAX_COMPLEXITY],
      'max-depth': ['error', MAX_DEPTH],
      'max-params': ['error', MAX_PARAMS],
      'max-lines': ['error', { max: MAX_COMPONENT_LINES, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': [
        'error',
        { max: MAX_FUNCTION_LINES, skipBlankLines: true, skipComments: true },
      ],
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      'import/no-cycle': 'error',
      'no-restricted-imports': ['error', { patterns: [FEATURE_DEEP_IMPORT, TOKEN_CRYPTO_IMPORT] }],
      ...a11yRulesAsErrors,
      'simple-import-sort/imports': [
        'error',
        { groups: [['^react'], ['^@?\\w'], ['^@/'], ['^\\.'], ['\\.css$']] },
      ],
    },
  },
  {
    // Next.js route segments: [id], [[...sign-in]], (app), @slot.
    files: ['src/app/**'],
    rules: { 'check-file/folder-naming-convention': ['error', { '**/': APP_ROUTER_CASE }] },
  },
  {
    // Type-aware rules (TypeScript sources only).
    files: ['**/*.{ts,tsx,mts}'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: { '@typescript-eslint/switch-exhaustiveness-check': 'error' },
  },
  {
    files: ['src/engine/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [FEATURE_DEEP_IMPORT, ENGINE_FORBIDDEN_IMPORTS, TOKEN_CRYPTO_IMPORT] },
      ],
    },
  },
  {
    files: TOKEN_CRYPTO_ALLOWED,
    rules: { 'no-restricted-imports': ['error', { patterns: [FEATURE_DEEP_IMPORT] }] },
  },
  {
    // Components are measured by file length (max-lines), not function length.
    files: ['**/*.tsx'],
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    files: TEST_FILES,
    rules: {
      'max-lines-per-function': 'off',
      '@typescript-eslint/consistent-type-assertions': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    // The logger is the only place that may write to the console.
    files: ['src/lib/logger.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    // Generated code (shadcn/ui, design tokens) is exempt from size and style limits.
    files: GENERATED_FILES,
    rules: {
      'max-lines': 'off',
      'max-lines-per-function': 'off',
      complexity: 'off',
      '@typescript-eslint/consistent-type-assertions': 'off',
    },
  },
);
