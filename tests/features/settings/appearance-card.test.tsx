// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildSettingsView } from '@/features/settings';

import { AppearanceCard } from '../../../src/features/settings/components/appearance-card';
import { renderScreen } from '../../components/view-harness';

import '../../components/dom-setup';

const mocks = vi.hoisted(() => ({
  theme: 'dark' as string | undefined,
  setTheme: vi.fn(),
  router: { refresh: vi.fn() },
  setUserSettings: vi.fn(),
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: mocks.theme, setTheme: mocks.setTheme }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mocks.router,
}));

vi.mock('../../../src/features/settings/actions/settings-actions', () => ({
  setUserSettings: mocks.setUserSettings,
}));

const VIEW = buildSettingsView({
  today: '2026-11-10',
  team: {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Frontend',
    timezone: 'Asia/Kolkata',
    workingWeekdays: [1, 2, 3, 4, 5],
    hoursPerDay: 8,
    skills: [],
  },
  peopleCount: 6,
  holidayCalendar: null,
  holidays: [],
  stateMappings: [],
  reduceMotion: false,
  connection: null,
});

describe('AppearanceCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.theme = 'dark';
    mocks.setUserSettings.mockResolvedValue({ ok: true, data: { id: 'u1' } });
  });

  it('does not pre-check System in SSR markup when theme is unresolved on the server', () => {
    mocks.theme = undefined;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <AppearanceCard view={VIEW} />
      </QueryClientProvider>,
    );
    const container = document.createElement('div');
    container.innerHTML = html;
    const radios = Array.from(container.querySelectorAll('[role="radio"]'));
    expect(radios).toHaveLength(3);
    for (const radio of radios) {
      expect(radio).toHaveAttribute('aria-checked', 'false');
    }
  });

  it.each([
    ['light', 'Light'],
    ['dark', 'Dark'],
    ['system', 'System'],
  ] as const)('checks %s radio cleanly on mount without mismatching System', (themeValue, label) => {
    mocks.theme = themeValue;
    renderScreen(<AppearanceCard view={VIEW} />);

    for (const name of ['Light', 'Dark', 'System']) {
      expect(screen.getByRole('radio', { name })).toHaveAttribute(
        'aria-checked',
        name === label ? 'true' : 'false',
      );
    }
  });

  it('persists theme changes on click and keyboard navigation', async () => {
    const user = userEvent.setup();
    mocks.theme = 'light';
    const { client, rerender } = renderScreen(<AppearanceCard view={VIEW} />);

    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(mocks.setTheme).toHaveBeenCalledWith('dark');

    mocks.theme = 'dark';
    rerender(
      <QueryClientProvider client={client}>
        <AppearanceCard view={VIEW} />
      </QueryClientProvider>,
    );
    expect(screen.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'false');

    screen.getByRole('radio', { name: 'Dark' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(mocks.setTheme).toHaveBeenCalledWith('system');
  });
});
