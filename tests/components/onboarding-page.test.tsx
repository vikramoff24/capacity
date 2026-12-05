// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import OnboardingPage from '@/app/onboarding/page';
import { ThemedCreateOrganization } from '@/components/themed-create-organization';

import './dom-setup';

const mocks = vi.hoisted(() => ({
  lastProps: undefined as Record<string, unknown> | undefined,
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}));

vi.mock('@/mocks/mode', () => ({
  isMockMode: () => true,
}));

vi.mock('@clerk/nextjs', () => ({
  CreateOrganization: (props: Record<string, unknown>) => {
    mocks.lastProps = props;
    return (
      <div>
        <h1>Create organization</h1>
      </div>
    );
  },
}));

describe('OnboardingPage & ThemedCreateOrganization', () => {
  beforeEach(() => {
    mocks.lastProps = undefined;
  });

  it('renders only one h1 on OnboardingPage (provided by CreateOrganization)', () => {
    render(<OnboardingPage />);
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Create organization');
  });

  it('configures CreateOrganization to skip the invitation step and continue to /onboarding/team', () => {
    render(<ThemedCreateOrganization />);
    expect(mocks.lastProps).toMatchObject({
      afterCreateOrganizationUrl: '/onboarding/team',
      skipInvitationScreen: true,
    });
  });
});
