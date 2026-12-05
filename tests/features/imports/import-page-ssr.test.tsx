// @vitest-environment jsdom
/** Verifies `/settings/import` SSR + React 19 hydration produces zero hydration / useId mismatches (#9). */
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LazyImportScreen } from '@/features/imports';

import '../../components/dom-setup';

vi.mock('@/features/imports/actions/import-actions', () => ({
  previewImport: vi.fn(),
  confirmImport: vi.fn(),
}));

describe('/settings/import SSR hydration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('hydrates LazyImportScreen from SSR HTML without React useId or tree mismatches', async () => {
    // Resolve the React.lazy chunk first so SSR renderToString renders the full tree instead of aborting on Suspense.
    const warm = render(
      <QueryClientProvider client={new QueryClient()}>
        <LazyImportScreen />
      </QueryClientProvider>,
    );
    await screen.findByRole('heading', { name: 'Import' });
    warm.unmount();

    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      errors.push(args.map(String).join(' '));
    });

    const serverClient = new QueryClient();
    const html = renderToString(
      <QueryClientProvider client={serverClient}>
        <LazyImportScreen />
      </QueryClientProvider>,
    );
    expect(html).toContain('Import');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);

    const clientClient = new QueryClient();
    const mounted = { unmount: () => {} };
    await act(async () => {
      const root = hydrateRoot(
        container,
        <QueryClientProvider client={clientClient}>
          <LazyImportScreen />
        </QueryClientProvider>,
      );
      mounted.unmount = () => root.unmount();
    });

    expect(container.querySelector('h1')?.textContent).toBe('Import');

    spy.mockRestore();
    await act(async () => {
      mounted.unmount();
    });
    expect(errors).toEqual([]);
  });
});
