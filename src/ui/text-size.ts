// Text size: with zoom turned off, players who want bigger text scale the
// whole game here (layout included). Remembered on this device.

import { useSyncExternalStore } from 'react';

export type TextSize = 'normal' | 'large' | 'xlarge';
export const TEXT_SIZES: { value: TextSize; label: string; scale: number }[] = [
  { value: 'normal', label: 'Normal', scale: 1 },
  { value: 'large', label: 'Large', scale: 1.12 },
  { value: 'xlarge', label: 'Extra large', scale: 1.25 },
];
const KEY = 'nba-manager:text-size';
const listeners = new Set<() => void>();

function read(): TextSize {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'large' || v === 'xlarge' ? v : 'normal';
  } catch {
    return 'normal';
  }
}

let current: TextSize = typeof window === 'undefined' ? 'normal' : read();

/** Scale the page. CSS zoom keeps the layout proportional (supported by Safari, Chrome and current Firefox). */
export function applyTextSize(size: TextSize = current) {
  if (typeof document === 'undefined') return;
  const scale = TEXT_SIZES.find((s) => s.value === size)?.scale ?? 1;
  (document.documentElement.style as CSSStyleDeclaration & { zoom: string }).zoom = scale === 1 ? '' : String(scale);
  document.documentElement.dataset.textSize = size;
}

export function setTextSize(size: TextSize) {
  current = size;
  try {
    localStorage.setItem(KEY, size);
  } catch {
    /* private mode: this visit only */
  }
  applyTextSize(size);
  listeners.forEach((l) => l());
}

export function useTextSize(): TextSize {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
