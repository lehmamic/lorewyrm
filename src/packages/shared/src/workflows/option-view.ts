import { type ChoiceState, isLimitBroken, type OptionGroup, type OptionState } from '@lorewyrm/plugin-api';

import { type TextPart, textParts } from '../links/text-part';

export type OptionContext = {
  state: ChoiceState | undefined;
  picked: readonly string[];
  replaces?: readonly string[];
  kept?: readonly string[];
};

export type OptionView = {
  id: string;
  description?: TextPart[];
  group?: OptionGroup;
  lockedReason?: string;
  confirm?: OptionState['confirm'];
};

function reasonAgainst(id: string, { state, picked, replaces = [], kept }: OptionContext): string | undefined {
  const next = [...picked.filter((other) => !replaces.includes(other)), id];
  return state?.limits?.find((limit) => limit.options.includes(id) && isLimitBroken(limit, next, kept))?.reason;
}

export function optionView<TOption extends OptionView>(option: TOption, context: OptionContext): TOption & OptionView {
  const own = context.state?.options?.[option.id];
  const isPicked = context.picked.includes(option.id);
  return {
    ...option,
    description: own?.description === undefined ? option.description : textParts(own.description),
    group: own?.group ?? option.group,
    lockedReason: isPicked ? undefined : reasonAgainst(option.id, context),
    confirm: isPicked ? undefined : own?.confirm,
  };
}

export function withoutOwned<TOption extends { id: string }>(
  options: readonly TOption[],
  owned: readonly { id: string }[],
  picked: readonly string[],
): TOption[] {
  return options.filter(({ id }) => picked.includes(id) || !owned.some((entry) => entry.id === id));
}
