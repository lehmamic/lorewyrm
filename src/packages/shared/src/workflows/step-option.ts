import type { RollDescription } from '@lorewyrm/plugin-api';

import type { TextPart } from '../links/text-part';
import type { OptionOrigin, OptionStatus, OptionView } from './option-view';

export type OptionMore = { entryId: string } | { text: string };

export type OptionData = {
  id: string;
  label: string;
  facts?: string;
  description?: TextPart[];
  more?: OptionMore;
  entryId?: string;
  image?: string;
  group?: { order: number; label: string };
  roll?: RollDescription;
};

export type StepOption = OptionData & {
  status: OptionStatus;
  owned?: OptionOrigin;
  confirm?: { title: string; description?: string };
  further?: OptionView['further'];
  recommended?: { from?: string };
};
