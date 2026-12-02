'use client';

import { useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { ChevronUpIcon } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getMockScenario, MOCK_SCENARIOS, type MockScenario, setMockScenario } from '@/mocks/scenarios';

const SCENARIO_LABELS: Record<MockScenario, string> = {
  default: 'Default',
  empty: 'Empty',
  error: 'Error',
  slow: 'Slow',
};

const isScenario = (value: string): value is MockScenario => MOCK_SCENARIOS.some((s) => s === value);

/**
 * The "Mock data" pill (plan, Task 11), fixed bottom-left on wide screens and just above the bottom nav on
 * phones, so nobody mistakes mock numbers for real ones. Its menu switches the MSW scenario; every query then
 * is fetched again under the new one.
 */
export function MockBanner() {
  const queryClient = useQueryClient();
  const [scenario, setScenario] = useState<MockScenario>(getMockScenario);

  const choose = (value: string) => {
    if (!isScenario(value)) return;
    setMockScenario(value);
    setScenario(value);
    // Reset, not just invalidate: the screens show the new scenario's state, not the data they had.
    void queryClient.resetQueries();
  };

  return (
    <div className="fixed bottom-18 left-3 z-50 app:bottom-4 app:left-4">
      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-brand px-4 text-sm font-medium text-brand-foreground shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ring app:min-h-9">
          <span aria-hidden className="size-2 rounded-pill bg-brand-foreground" />
          Mock data
          {scenario !== 'default' && <span className="font-normal">· {SCENARIO_LABELS[scenario]}</span>}
          <ChevronUpIcon aria-hidden className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="min-w-44">
          <DropdownMenuLabel>Mock scenario</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={scenario} onValueChange={choose}>
            {MOCK_SCENARIOS.map((value) => (
              <DropdownMenuRadioItem key={value} value={value}>
                {SCENARIO_LABELS[value]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
