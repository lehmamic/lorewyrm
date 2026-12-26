import type { RollDescription } from '@lorewyrm/plugin-api';

import type { TextPart } from '../links/text-part';

export type StepOption = {
  id: string;
  label: string;
  description?: TextPart[];
  entryId?: string;
  image?: string;
  group?: { order: number; label: string };
  roll?: RollDescription;
  lockedReason?: string;
  confirm?: { title: string; description?: string };
};
