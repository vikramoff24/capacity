// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CountUp } from '@/components/count-up';
import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';

import { setMediaQuery } from './dom-setup';

const COUNT_UP_SETTLED_MS = 3000;

describe('CountUp', () => {
  it('shows the final value immediately under reduced motion', () => {
    setMediaQuery(REDUCED_MOTION_MEDIA_QUERY, true);
    const { container } = render(<CountUp value={61} suffix="%" />);
    expect(container).toHaveTextContent(/^61%$/);
  });

  it('tells assistive technology only the final value', () => {
    render(<CountUp value={94} suffix="%" />);
    expect(screen.getByText('94%')).toHaveClass('sr-only');
  });

  it('counts up from zero to the value', async () => {
    const { container } = render(<CountUp value={6} />);
    const visible = container.querySelector('[aria-hidden="true"]');
    expect(visible).toHaveTextContent('0');
    await waitFor(() => expect(visible).toHaveTextContent('6'), { timeout: COUNT_UP_SETTLED_MS });
  });

  it('lands on the final value even when the browser pauses animation frames (hidden tab)', async () => {
    const paused = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
    const { container } = render(<CountUp value={11} decimals={1} />);
    const visible = container.querySelector('[aria-hidden="true"]');
    expect(visible).toHaveTextContent('0');
    await waitFor(() => expect(visible).toHaveTextContent(/^11$/), { timeout: COUNT_UP_SETTLED_MS });
    paused.mockRestore();
  });

  it('formats decimals in the team locale', () => {
    setMediaQuery(REDUCED_MOTION_MEDIA_QUERY, true);
    render(<CountUp value={4.5} decimals={1} suffix=" days" />);
    expect(screen.getByText('4.5 days')).toBeInTheDocument();
  });
});
