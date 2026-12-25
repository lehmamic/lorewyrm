import { useMemo } from 'react';

import type { ChoiceState } from '@lorewyrm/plugin-api';

import { useMeasures } from '../measures/use-measures';

export function measuredState(state: ChoiceState, text: (value: string) => string): ChoiceState {
  const optional = (value: string | undefined) => (value === undefined ? undefined : text(value));
  return {
    description: optional(state.description),
    options:
      state.options &&
      Object.fromEntries(
        Object.entries(state.options).map(([id, { description, group, confirm }]) => [
          id,
          {
            description: optional(description),
            group: group && { order: group.order, label: text(group.label) },
            confirm: confirm && { title: text(confirm.title), description: optional(confirm.description) },
          },
        ]),
      ),
    limits: state.limits?.map((limit) => ({ ...limit, reason: text(limit.reason) })),
    owned: state.owned?.map(({ id, label, origin, description }) => ({
      id,
      label: text(label),
      origin: text(origin),
      description: optional(description),
    })),
  };
}

export function useMeasuredState(state: ChoiceState | undefined): ChoiceState | undefined {
  const { text } = useMeasures();
  return useMemo(() => state && measuredState(state, text), [state, text]);
}
