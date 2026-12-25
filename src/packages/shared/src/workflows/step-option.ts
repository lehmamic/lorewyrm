import type { RollDescription } from '@lorewyrm/plugin-api';

export type StepOption = {
  id: string;
  label: string;
  description?: string;
  hasDetails: boolean;
  image?: string;
  group?: { order: number; label: string };
  roll?: RollDescription;
  lockedReason?: string;
  confirm?: { title: string; description?: string };
};
