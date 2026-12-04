import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requireOrg, requireTeamOrg, toOrgName } from '@/server/auth';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getOrganization: vi.fn(),
  ensureOrganisation: vi.fn(),
  findOrganisationId: vi.fn(),
  findFirstTeam: vi.fn(),
  db: { fake: 'db' },
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT:${path}`);
  }),
}));

vi.mock('@clerk/nextjs/server', () => ({
  auth: mocks.auth,
  clerkClient: async () => ({ organizations: { getOrganization: mocks.getOrganization } }),
}));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@/db/organisations', () => ({
  ensureOrganisation: mocks.ensureOrganisation,
  findOrganisationId: mocks.findOrganisationId,
}));
vi.mock('@/db/load-input', () => ({
  findFirstTeam: mocks.findFirstTeam,
}));
vi.mock('@/db/client', () => ({ getDb: () => mocks.db }));

const OUR_ORG_ID = '7f1c2c1e-4b8a-4a8e-9a57-2f1d1b0c9e11';
const OUR_TEAM = { id: '2f1d1b0c-4b8a-4a8e-9a57-7f1c2c1e9e11', name: 'Frontend' };

describe('toOrgName', () => {
  it('falls back to "My team" without an organisation', () => {
    expect(toOrgName(null)).toBe('My team');
  });

  it('falls back to "My team" for a blank name', () => {
    expect(toOrgName({ name: '   ' })).toBe('My team');
  });

  it('uses the trimmed organisation name', () => {
    expect(toOrgName({ name: ' Frontend ' })).toBe('Frontend');
  });
});

describe('requireOrg', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects to /sign-in when signed out', async () => {
    mocks.auth.mockResolvedValue({ userId: null, orgId: null });
    await expect(requireOrg()).rejects.toThrow('REDIRECT:/sign-in');
    expect(mocks.ensureOrganisation).not.toHaveBeenCalled();
  });

  it('redirects to /onboarding when signed in without an active organisation', async () => {
    mocks.auth.mockResolvedValue({ userId: 'user_1', orgId: null });
    await expect(requireOrg()).rejects.toThrow('REDIRECT:/onboarding');
    expect(mocks.ensureOrganisation).not.toHaveBeenCalled();
  });

  it('creates our organisation, named from Clerk, on its first visit', async () => {
    mocks.auth.mockResolvedValue({ userId: 'user_1', orgId: 'org_abc' });
    mocks.findOrganisationId.mockResolvedValue(undefined);
    mocks.getOrganization.mockResolvedValue({ name: 'Frontend' });
    mocks.ensureOrganisation.mockResolvedValue(OUR_ORG_ID);

    await expect(requireOrg()).resolves.toEqual({ clerkUserId: 'user_1', orgId: OUR_ORG_ID });
    expect(mocks.findOrganisationId).toHaveBeenCalledWith(mocks.db, 'org_abc');
    expect(mocks.ensureOrganisation).toHaveBeenCalledTimes(1);
    expect(mocks.ensureOrganisation).toHaveBeenCalledWith(mocks.db, 'org_abc', 'Frontend');
  });

  it('maps a known Clerk organisation without asking Clerk for its name', async () => {
    mocks.auth.mockResolvedValue({ userId: 'user_1', orgId: 'org_abc' });
    mocks.findOrganisationId.mockResolvedValue(OUR_ORG_ID);

    await expect(requireOrg()).resolves.toEqual({ clerkUserId: 'user_1', orgId: OUR_ORG_ID });
    expect(mocks.getOrganization).not.toHaveBeenCalled();
    expect(mocks.ensureOrganisation).not.toHaveBeenCalled();
  });
});

describe('requireTeamOrg', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects to /onboarding/team when the organisation has no team yet', async () => {
    mocks.auth.mockResolvedValue({ userId: 'user_1', orgId: 'org_abc' });
    mocks.findOrganisationId.mockResolvedValue(OUR_ORG_ID);
    mocks.findFirstTeam.mockResolvedValue(undefined);

    await expect(requireTeamOrg()).rejects.toThrow('REDIRECT:/onboarding/team');
    expect(mocks.findFirstTeam).toHaveBeenCalledWith(mocks.db, OUR_ORG_ID);
  });

  it('returns OrgContext when the organisation already has a team', async () => {
    mocks.auth.mockResolvedValue({ userId: 'user_1', orgId: 'org_abc' });
    mocks.findOrganisationId.mockResolvedValue(OUR_ORG_ID);
    mocks.findFirstTeam.mockResolvedValue(OUR_TEAM);

    await expect(requireTeamOrg()).resolves.toEqual({ clerkUserId: 'user_1', orgId: OUR_ORG_ID });
    expect(mocks.findFirstTeam).toHaveBeenCalledWith(mocks.db, OUR_ORG_ID);
  });

  it('redirects to /sign-in and /onboarding before checking teams', async () => {
    mocks.auth.mockResolvedValue({ userId: null, orgId: null });
    await expect(requireTeamOrg()).rejects.toThrow('REDIRECT:/sign-in');
    expect(mocks.findFirstTeam).not.toHaveBeenCalled();

    mocks.auth.mockResolvedValue({ userId: 'user_1', orgId: null });
    await expect(requireTeamOrg()).rejects.toThrow('REDIRECT:/onboarding');
    expect(mocks.findFirstTeam).not.toHaveBeenCalled();
  });
});
