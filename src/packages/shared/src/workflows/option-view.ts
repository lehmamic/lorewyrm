import type { ChoiceState, OptionGroup, OptionState } from '@lorewyrm/plugin-api';

export type OptionContext = {
  state: ChoiceState | undefined;
  picked: readonly string[];
  replaces?: readonly string[];
};

export type OptionView = {
  id: string;
  description?: string;
  group?: OptionGroup;
  lockedReason?: string;
  confirm?: OptionState['confirm'];
};

function reasonAgainst(id: string, { state, picked, replaces = [] }: OptionContext): string | undefined {
  const next = [...picked.filter((other) => !replaces.includes(other)), id];
  return state?.limits?.find(
    ({ options, max }) => options.includes(id) && next.filter((other) => options.includes(other)).length > max,
  )?.reason;
}

export function optionView<TOption extends OptionView>(option: TOption, context: OptionContext): TOption & OptionView {
  const own = context.state?.options?.[option.id];
  const isPicked = context.picked.includes(option.id);
  return {
    ...option,
    description: own?.description ?? option.description,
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
