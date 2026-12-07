// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Bars } from '@/components/bars';

import './dom-setup';

const items = [
  { id: 'va', label: 'VA', name: 'Vaibhav', value: 0.95, tip: 'Vaibhav · 95%' },
  { id: 'sh', label: 'SH', name: 'Shrey', value: 0.455, tip: 'Shrey · 46%' },
  { id: 'ad', label: 'AD', name: 'Aditiya', value: 0.55, highlight: true, tip: '200% on 12–13 Nov' },
];

describe('Bars', () => {
  it('renders every label, with the value in each bar’s accessible name', () => {
    render(<Bars items={items} />);
    expect(screen.getByText('VA')).toBeInTheDocument();
    expect(screen.getByText('SH')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vaibhav, 95%' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Shrey, 46%' })).toBeInTheDocument();
  });

  it('shows the highlighted bar’s tip until another bar is hovered', async () => {
    render(<Bars items={items} />);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('200% on 12–13 Nov');
  });

  it('pops the tip in an accessible tooltip on keyboard focus', async () => {
    const user = userEvent.setup();
    render(<Bars items={items} />);
    await user.tab();
    const bar = screen.getByRole('button', { name: 'Vaibhav, 95%' });
    expect(bar).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Vaibhav · 95%');
    expect(bar).toHaveAttribute('aria-describedby');
  });

  it('pops the tip on hover', async () => {
    const user = userEvent.setup();
    render(<Bars items={items} />);
    await user.hover(screen.getByRole('button', { name: 'Shrey, 46%' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Shrey · 46%');
  });

  it('renders the value pill without a protruding tooltip arrow', async () => {
    const user = userEvent.setup();
    render(<Bars items={items} />);
    await screen.findByRole('tooltip');
    expect(document.querySelector('[data-slot="tooltip-content"] svg')).toBeNull();
    await user.hover(screen.getByRole('button', { name: 'Shrey, 46%' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Shrey · 46%');
    expect(document.querySelector('[data-slot="tooltip-content"] svg')).toBeNull();
  });
});
