import {
  type ChoiceState,
  isLimitBroken,
  type OptionGroup,
  type OptionLimit,
  type OptionState,
} from '@lorewyrm/plugin-api';

import { type TextPart, textParts } from '../links/text-part';
import type { ShownOwnedOption } from './fixed-owned';

export type OptionStatus =
  { kind: 'open' } | { kind: 'limited'; reason: string } | { kind: 'unavailable'; reason: string } | { kind: 'taken' };

export type OptionOrigin = { origin: string; originEntryId?: string };

export type OptionContext = {
  state: ChoiceState | undefined;
  picked: readonly string[];
  replaces?: readonly string[];
  kept?: readonly string[];
  // What the app knows the character has, it counts only while the plugin says nothing about it.
  fixedOwned?: readonly ShownOwnedOption[];
  canRetake?: (id: string) => boolean;
  // Limits of the app: they lock an option in place and never close it.
  appLimits?: readonly OptionLimit[];
};

export type OptionView = {
  id: string;
  description?: TextPart[];
  group?: OptionGroup;
  status: OptionStatus;
  owned?: OptionOrigin;
  confirm?: OptionState['confirm'];
  // Set while the option is picked and can be picked once more.
  further?: Pick<OptionView, 'confirm'>;
  // Set when the plugin marks the option as important, from is the entry the suggestion belongs to.
  recommended?: { from?: string };
};

export function lockedReasonOf(status: OptionStatus): string | undefined {
  return status.kind === 'limited' || status.kind === 'unavailable' ? status.reason : undefined;
}

export function joinedConfirm(confirms: readonly OptionView['confirm'][]): OptionView['confirm'] {
  const [first, ...others] = confirms.flatMap((confirm) => confirm ?? []);
  if (!first || others.length === 0) {
    return first;
  }
  const description = [first.description, ...others.flatMap(({ title, description }) => [title, description])];
  return { title: first.title, description: description.filter(Boolean).join(' ') };
}

function statusOf(id: string, context: OptionContext, isOwned: boolean): OptionStatus {
  const { state, picked, replaces = [], kept, appLimits = [] } = context;
  const next = [...picked.filter((other) => !replaces.includes(other)), id];
  const broken = (limits: readonly OptionLimit[]) =>
    limits.filter((limit) => limit.options.includes(id) && isLimitBroken(limit, next, kept));
  const ofPlugin = broken(state?.limits ?? []);
  const closing = ofPlugin.find((limit) => limit.max === 0);
  if (closing) {
    return { kind: isOwned ? 'limited' : 'unavailable', reason: closing.reason };
  }
  const [first] = [...ofPlugin, ...broken(appLimits)];
  return first ? { kind: 'limited', reason: first.reason } : { kind: 'open' };
}

// A number may be raised on a target the character already has, only the limits lock it.
export function targetView(id: string, context: OptionContext) {
  const { state } = context;
  return optionView({ id }, { ...context, state: state && { ...state, owned: undefined } });
}

type ViewInput = { id: string; description?: TextPart[]; group?: OptionGroup };

export function optionView<TOption extends ViewInput>(
  option: TOption,
  context: OptionContext,
): TOption & Pick<OptionView, 'status' | 'owned' | 'confirm' | 'further' | 'recommended'> {
  const { id } = option;
  const own = context.state?.options?.[id];
  const isPicked = context.picked.includes(id);
  const stated = context.state?.owned?.find((owned) => owned.id === id);
  const fixed = context.state?.owned ? undefined : context.fixedOwned?.find((owned) => owned.id === id);
  const source: ShownOwnedOption | undefined = stated ?? fixed;
  const isTaken = stated ? !stated.repeatable : fixed !== undefined && !context.canRetake?.(id);
  const nextStatus: OptionStatus = isTaken ? { kind: 'taken' } : statusOf(id, context, source !== undefined);
  const status: OptionStatus = isPicked ? { kind: 'open' } : nextStatus;
  const isFurther = isPicked && own?.repeatable === true && nextStatus.kind === 'open';
  return {
    ...option,
    description:
      own?.description === undefined
        ? (option.description ?? textParts(source?.description))
        : textParts(own.description),
    group: own?.group ?? option.group,
    status,
    owned: source && { origin: source.origin, originEntryId: source.originEntryId },
    confirm: isPicked ? undefined : own?.confirm,
    ...(isFurther && { further: { confirm: own.confirm } }),
    ...(own?.recommended && { recommended: { from: context.state?.suggestion?.from } }),
  };
}
