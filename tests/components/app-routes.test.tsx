// @vitest-environment jsdom
/** The app shell's route files: the error boundary, the loading state and the 404 page. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import AppError from '@/app/(app)/error';
import OverviewLoading from '@/app/(app)/loading';
import NotFound from '@/app/not-found';

import './dom-setup';

describe('app routes', () => {
  it('error.tsx says what happened and Retry resets the segment', async () => {
    const user = userEvent.setup();
    const reset = vi.fn();
    render(<AppError error={new Error('boom')} reset={reset} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Couldn’t load this page. Check your connection and try again.',
    );
    expect(screen.getByRole('alert')).not.toHaveTextContent('boom');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(reset).toHaveBeenCalledOnce();
  });

  it('loading.tsx announces loading', () => {
    render(<OverviewLoading />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  });

  it('not-found.tsx links back to the Overview', () => {
    render(<NotFound />);
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Overview' })).toHaveAttribute('href', '/');
  });
});
