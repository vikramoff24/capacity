// @vitest-environment jsdom
import type { UseQueryResult } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { QueryState } from '@/components/query-state';

import './dom-setup';

/** Builds just the parts of a query result that QueryState reads. */
function fakeQuery<T>(overrides: Partial<UseQueryResult<T, Error>>): UseQueryResult<T, Error> {
  return {
    status: 'pending',
    data: undefined,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  } as UseQueryResult<T, Error>;
}

const renderList = (query: UseQueryResult<string[], Error>, errorMessage?: string) =>
  render(
    <QueryState query={query} empty={<p>No people yet.</p>} errorMessage={errorMessage}>
      {(names) => (
        <ul>
          {names.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      )}
    </QueryState>,
  );

describe('QueryState', () => {
  it('shows a skeleton while loading', () => {
    renderList(fakeQuery({ status: 'pending' }));
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows an error card whose Retry refetches', async () => {
    const user = userEvent.setup();
    const query = fakeQuery<string[]>({ status: 'error', error: new Error('boom') });
    renderList(query, 'Couldn’t load the overview.');
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load the overview.');
    expect(screen.getByRole('alert')).not.toHaveTextContent('boom');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(query.refetch).toHaveBeenCalledOnce();
  });

  it('has a default error message that says what to do', () => {
    renderList(fakeQuery({ status: 'error', error: new Error('boom') }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Couldn’t load this. Check your connection and try again.',
    );
  });

  it('shows the empty state when the data is an empty list', () => {
    renderList(fakeQuery({ status: 'success', data: [] }));
    expect(screen.getByText('No people yet.')).toBeInTheDocument();
  });

  it('renders the data when there is some', () => {
    renderList(fakeQuery({ status: 'success', data: ['Shrey', 'Yasir'] }));
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByText('No people yet.')).not.toBeInTheDocument();
  });

  it('takes a custom emptiness check and skeleton', () => {
    render(
      <QueryState
        query={fakeQuery({ status: 'success', data: { total: 0 } })}
        empty={<p>Nothing assigned.</p>}
        isEmpty={(data) => data.total === 0}
      >
        {(data) => <p>{data.total}</p>}
      </QueryState>,
    );
    expect(screen.getByText('Nothing assigned.')).toBeInTheDocument();
  });
});
