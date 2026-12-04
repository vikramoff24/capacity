'use client';

import { WorkingWeekPicker as SharedWorkingWeekPicker } from '@/components/working-week-picker';

import { SETTINGS_COPY } from '../constants/settings-copy';

const COPY = SETTINGS_COPY.team;

interface WorkingWeekPickerProps {
  value: readonly number[];
  onChange: (days: number[]) => void;
}

/** Seven toggle buttons, Monday to Sunday (canvas "Settings" → Working week); solid = a working day. */
export function WorkingWeekPicker({ value, onChange }: WorkingWeekPickerProps) {
  return (
    <SharedWorkingWeekPicker
      value={value}
      onChange={onChange}
      label={COPY.workingWeek}
      days={COPY.days}
      dayNames={COPY.dayNames}
    />
  );
}
