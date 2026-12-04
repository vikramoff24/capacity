// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UserMenu } from '@/components/user-menu';
import { clerkAppearance } from '@/lib/clerk-appearance';

import './dom-setup';

const mocks = vi.hoisted(() => ({
  resolvedTheme: 'light' as string | undefined,
  lastAppearance: undefined as unknown,
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: mocks.resolvedTheme }),
}));

vi.mock('@clerk/nextjs', () => ({
  UserButton: ({ appearance }: { appearance?: unknown }) => {
    mocks.lastAppearance = appearance;
    return (
      <button type="button" aria-label="User menu">
        VK
      </button>
    );
  },
}));

describe('UserMenu', () => {
  beforeEach(() => {
    mocks.resolvedTheme = 'light';
    mocks.lastAppearance = undefined;
  });

  it('renders Clerk UserButton inside a 44px wrapper with light theme appearance', () => {
    const { container } = render(<UserMenu />);
    const button = screen.getByRole('button', { name: 'User menu' });
    expect(button).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('grid', 'size-11', 'shrink-0', 'place-items-center');
    expect(mocks.lastAppearance).toEqual({
      ...clerkAppearance('light'),
      elements: {
        userButtonTrigger: 'size-11 rounded-full',
        userButtonAvatarBox: 'size-9',
      },
    });
  });

  it('passes dark theme appearance when resolvedTheme is dark', () => {
    mocks.resolvedTheme = 'dark';
    render(<UserMenu />);
    expect(mocks.lastAppearance).toEqual({
      ...clerkAppearance('dark'),
      elements: {
        userButtonTrigger: 'size-11 rounded-full',
        userButtonAvatarBox: 'size-9',
      },
    });
  });
});

describe('LazyUserMenu', () => {
  beforeEach(() => {
    mocks.resolvedTheme = 'light';
    mocks.lastAppearance = undefined;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('renders nothing in mock mode', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'mock');
    vi.resetModules();
    const { LazyUserMenu } = await import('@/components/lazy-user-menu');
    const { container } = render(<LazyUserMenu />);
    expect(container).toBeEmptyDOMElement();
  });

  it('lazily renders UserMenu in live mode', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'live');
    vi.resetModules();
    const { LazyUserMenu } = await import('@/components/lazy-user-menu');
    render(<LazyUserMenu />);
    expect(await screen.findByRole('button', { name: 'User menu' })).toBeInTheDocument();
  });
});
