import type { ReactNode } from 'react';

export type CommandTarget = {
  path: string;
  label: string;
  icon: ReactNode;
};

export function matchTargets(targets: readonly CommandTarget[], search: string): CommandTarget[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);

  return targets.filter(({ label }) => words.every((word) => label.toLowerCase().includes(word)));
}
