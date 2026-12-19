import type { RollDescription } from '@dm-tool/system-api';

export type StepOption = {
  id: string;
  label: string;
  description?: string;
  hasDetails: boolean;
  image?: string;
  group?: { order: number; label: string };
  roll?: RollDescription;
};
