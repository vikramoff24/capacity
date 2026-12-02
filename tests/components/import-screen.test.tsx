// @vitest-environment jsdom
/** Settings → Import: choose a file, see the preview with its problems, confirm; big files never upload. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LazyImportScreen as ImportScreen } from '@/features/imports';

import { renderScreen } from './view-harness';

import './dom-setup';

const actions = vi.hoisted(() => ({ previewImport: vi.fn(), confirmImport: vi.fn() }));
vi.mock('@/features/imports/actions/import-actions', () => actions);

const PREVIEW = {
  previewId: '00000000-0000-4000-8000-000000000123',
  kind: 'excel',
  fileName: 'tracker.xlsx',
  preview: {
    people: [{ name: 'Aditiya' }, { name: 'Yasir' }],
    leaves: [],
    holidays: [],
    workItems: [],
    allocations: [],
    problems: [
      {
        row: 4,
        sheet: 'Leaves',
        code: 'unknown_person',
        message: 'No one called “Adi” on the team; row skipped.',
        skipped: true,
      },
      {
        row: 7,
        sheet: 'Team',
        code: 'missing_role',
        message: 'No role; imported without one.',
        skipped: false,
      },
    ],
  },
};

const MB = 1024 * 1024;
const fileOf = (bytes: number, name = 'tracker.xlsx') => new File([new Uint8Array(bytes)], name);

beforeEach(() => {
  actions.previewImport.mockResolvedValue({ ok: true, data: PREVIEW });
  actions.confirmImport.mockResolvedValue({ ok: true, data: { created: 2, updated: 0, markedMissing: 0 } });
});

describe('ImportScreen', () => {
  it('previews a workbook with its problems and confirms it', async () => {
    const user = userEvent.setup();
    renderScreen(<ImportScreen />);
    await user.upload(await screen.findByLabelText('File'), fileOf(1000));
    await user.click(screen.getByRole('switch', { name: /Assignments sheet/ }));
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    const preview = await screen.findByRole('region', { name: 'Preview · tracker.xlsx' });
    const form: FormData = actions.previewImport.mock.calls[0]?.[0];
    expect(form.get('kind')).toBe('excel');
    expect(form.get('includeAssignments')).toBe('true');
    expect(within(preview).getByText('2 problems')).toBeInTheDocument();
    expect(within(preview).getByText('No one called “Adi” on the team; row skipped.')).toBeInTheDocument();
    expect(within(preview).getByText('Leaves · row 4')).toBeInTheDocument();
    await user.click(within(preview).getByRole('button', { name: 'Confirm import' }));
    await waitFor(() => expect(actions.confirmImport).toHaveBeenCalledWith({ previewId: PREVIEW.previewId }));
    expect(await screen.findByRole('link', { name: 'Open People' })).toHaveAttribute('href', '/people');
    expect(screen.getByRole('status')).toHaveTextContent('Imported · 2 new, 0 updated');
  });

  it('refuses a file over 5 MB without uploading it', async () => {
    const user = userEvent.setup();
    renderScreen(<ImportScreen />);
    await user.upload(await screen.findByLabelText('File'), fileOf(6 * MB));
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    expect(await screen.findByText('That file is larger than 5 MB.')).toBeInTheDocument();
    expect(actions.previewImport).not.toHaveBeenCalled();
  });

  it('asks for a file, sends a CSV’s effort unit, and shows the server’s error', async () => {
    const user = userEvent.setup();
    actions.previewImport.mockResolvedValue({
      ok: false,
      code: 'INVALID_INPUT',
      message: 'The file has no ID column.',
    });
    renderScreen(<ImportScreen />);
    await user.click(await screen.findByRole('button', { name: 'Preview' }));
    expect(await screen.findByText('Choose a file to import')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Azure DevOps CSV' }));
    await user.click(screen.getByRole('radio', { name: 'Days' }));
    await user.upload(await screen.findByLabelText('File'), fileOf(100, 'query.csv'));
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The file has no ID column.');
    const form: FormData = actions.previewImport.mock.calls[0]?.[0];
    expect(form.get('kind')).toBe('azure_devops_csv');
    expect(form.get('effortUnit')).toBe('days');
  });
});
