// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Ring } from '@/components/ring';
import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';

import { setMediaQuery } from './dom-setup';

describe('Ring', () => {
  it('exposes its value and label as one accessible image', () => {
    render(<Ring value={0.94} label="Tight · 16 / 17 days" />);
    expect(screen.getByRole('img', { name: '94% · Tight · 16 / 17 days' })).toBeInTheDocument();
  });

  it('takes a fuller description when given one', () => {
    render(<Ring value={0.94} label="Tight" aria-label="16 of 17 available days assigned this week" />);
    expect(
      screen.getByRole('img', { name: '16 of 17 available days assigned this week' }),
    ).toBeInTheDocument();
  });

  it('shows the label and, under reduced motion, renders the static arc at once', () => {
    setMediaQuery(REDUCED_MOTION_MEDIA_QUERY, true);
    const { container } = render(<Ring value={0.94} label="Tight" />);
    expect(container).toHaveTextContent('94%');
    expect(container).toHaveTextContent('Tight');
    const arc = container.querySelector('circle.stroke-brand');
    expect(arc).toHaveAttribute('stroke-dasharray', '0.94 1');
  });

  it('clamps values outside 0..1 for the arc but still reports them', () => {
    render(<Ring value={1.2} label="Over" />);
    expect(screen.getByRole('img', { name: '120% · Over' })).toBeInTheDocument();
  });
});
