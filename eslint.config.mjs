import { FlatCompat } from '@eslint/eslintrc';
import checkFile from 'eslint-plugin-check-file';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';

import styleCustomPropsOnly from './eslint/rules/style-custom-props-only.js';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const MAX_COMPONENT_LINES = 300;

/** Names a tool requires exactly (see docs/react-coding-standards.md, "File & Folder Naming"). */
const TOOL_MANDATED_NAMES = [
  '.github/pull_request_template.md',
  '**/README.md',
  '**/LICENSE',
  '**/CLAUDE.md',
  '**/SKILL.md',
  'drizzle/*.sql',
];

/** kebab-case; digits may lead a part (`2026-11-30-stage-1a.md`, `nov-2026.ts`). */
const KEBAB = '+([a-z0-9])*(-+([a-z0-9]))';
/** Folders: kebab-case, plus the dot-folders tools require. */
const FOLDER_CASE = `@(.claude|.github|${KEBAB})`;
/** Next.js app router segments with kebab-case names: [id], [...slug], [[...sign-in]], (app), @slot. */
const APP_ROUTER_CASE = `@(${KEBAB}|\\[${KEBAB}\\]|\\[...${KEBAB}\\]|\\[\\[...${KEBAB}\\]\\]|\\(${KEBAB}\\)|\\@${KEBAB})`;

export default tseslint.config(
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'build/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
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
    files: ['**/*.tsx'],
    ignores: ['src/components/ui/**'],
    rules: {
      'max-lines': ['error', { max: MAX_COMPONENT_LINES, skipBlankLines: true, skipComments: true }],
    },
  },
);
