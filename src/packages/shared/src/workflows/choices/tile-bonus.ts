import type { ChoiceState } from '@lorewyrm/plugin-api';

import type { BonusChoice } from '../bonus-choices';

export type TileBonus = BonusChoice & { state: ChoiceState | undefined; error: string | undefined };
