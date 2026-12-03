'use client';

import { controlClass } from '@/components/labelled-field';
import { PanelCard } from '@/components/panel-card';
import { cn } from '@/lib/cn';
import { STATE_CATEGORIES, type StateCategory } from '@/lib/domain';
import { notify } from '@/lib/notify';

import { SETTINGS_COPY } from '../constants/settings-copy';
import { useSetStateMapping } from '../hooks/use-settings-mutations';
import type { SettingsView } from '../types/settings-view';

const COPY = SETTINGS_COPY.states;

const isCategory = (value: string): value is StateCategory => STATE_CATEGORIES.some((c) => c === value);

/** "State mapping" (canvas "Settings"): each Azure DevOps state and the group it counts as. */
export function StateMappingTable({ view, index }: { view: SettingsView; index?: number }) {
  const setMapping = useSetStateMapping();

  return (
    <PanelCard title={COPY.title} index={index}>
      <p className="text-xs text-muted-foreground">{COPY.intro}</p>
      <ul>
        {view.stateMappings.map((m) => (
          <li
            key={m.rawState}
            className="flex items-center justify-between gap-3 border-t border-border py-2.5 text-sm"
          >
            <span>{m.rawState}</span>
            <select
              aria-label={COPY.category(m.rawState)}
              value={m.category}
              disabled={setMapping.isPending}
              onChange={(e) => {
                const category = e.target.value;
                if (isCategory(category)) {
                  setMapping.mutate(
                    { rawState: m.rawState, category },
                    { onSuccess: () => void notify.success(COPY.saved) },
                  );
                }
              }}
              className={cn(controlClass(), 'w-36 flex-none rounded-pill')}
            >
              {STATE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {COPY.categories[c]}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </PanelCard>
  );
}
