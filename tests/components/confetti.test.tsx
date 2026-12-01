// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Confetti } from '@/components/confetti';
import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';

import { setMediaQuery } from './dom-setup';

const BURST_DOTS = 8;

describe('Confetti', () => {
  it('bursts eight dots, hidden from assistive technology, when triggered', () => {
    const { container } = render(<Confetti trigger={1} />);
    const burst = container.firstElementChild;
    expect(burst).toHaveAttribute('aria-hidden', 'true');
    expect(burst?.children).toHaveLength(BURST_DOTS);
  });

  it('renders nothing until triggered', () => {
    const { container } = render(<Confetti trigger={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing under reduced motion', () => {
    setMediaQuery(REDUCED_MOTION_MEDIA_QUERY, true);
    const { container } = render(<Confetti trigger={1} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('replays the burst for each new trigger value', () => {
    const { container, rerender } = render(<Confetti trigger={1} />);
    const first = container.firstElementChild;
    rerender(<Confetti trigger={2} />);
    expect(container.firstElementChild).not.toBe(first);
  });
});
