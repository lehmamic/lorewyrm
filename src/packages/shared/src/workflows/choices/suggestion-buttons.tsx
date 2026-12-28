import { useLingui } from '@lingui/react/macro';
import { WandSparkles } from 'lucide-react';
import { type Dispatch, useRef } from 'react';

import { Button } from '@lorewyrm/design-system';
import {
  type CharacterDraft,
  type Choice,
  type ChoiceSelection,
  type ChoiceState,
  pickedIds,
  type PluginPack,
} from '@lorewyrm/plugin-api';

import type { OptionView } from '../option-view';
import { suggestionAction, suggestionApplies } from '../suggestion';
import { useEntryName } from '../use-entry-name';
import { useOptionConfirmation } from '../use-option-confirmation';
import type { WorkflowDraftAction } from '../workflow-draft';
import { ChoiceActions } from './choice-field.styled';

export type Suggestable = {
  key: string;
  choice: Choice;
  state: ChoiceState | undefined;
  selection: ChoiceSelection | undefined;
};

type Suggested = Suggestable & { suggested: ChoiceSelection; from: string | undefined };

// One dialog asks for everything a suggestion would choose.
function confirmOf(items: readonly Suggested[]): OptionView['confirm'] {
  const [first, ...others] = items.flatMap(({ suggested, selection, state }) => {
    const chosen = pickedIds(selection);
    return pickedIds(suggested).flatMap((id) => (chosen.includes(id) ? [] : (state?.options?.[id]?.confirm ?? [])));
  });
  if (!first || others.length === 0) {
    return first;
  }
  const description = [first.description, ...others.flatMap(({ title, description }) => [title, description])];
  return { title: first.title, description: description.filter(Boolean).join(' ') };
}

type SuggestionButtonProps = {
  items: readonly Suggested[];
  pack: PluginPack;
  onApply: (items: readonly Suggested[]) => void;
};

function SuggestionButton({ items, pack, onApply }: SuggestionButtonProps) {
  const { t } = useLingui();
  const name = useEntryName(pack, items[0]!.from);

  return (
    <Button iconStart={<WandSparkles aria-hidden />} onClick={() => onApply(items)}>
      {name ? t`Use suggestion for ${name}` : t`Use suggestion`}
    </Button>
  );
}

type SuggestionButtonsProps = {
  items: readonly Suggestable[];
  character: CharacterDraft;
  pack: PluginPack;
  dispatch: Dispatch<WorkflowDraftAction>;
};

export function SuggestionButtons({ items, character, pack, dispatch }: SuggestionButtonsProps) {
  const { ask, wrap } = useOptionConfirmation();
  const actions = useRef<HTMLDivElement>(null);
  const offered = items.flatMap((item): Suggested[] => {
    const suggestion = item.state?.suggestion;
    return suggestion && suggestionApplies(item.choice, suggestion.selection, item.selection)
      ? [{ ...item, suggested: suggestion.selection, from: suggestion.from }]
      : [];
  });
  if (!items.some(({ state }) => state?.suggestion)) {
    return null;
  }

  const apply = (chosen: readonly Suggested[]) =>
    ask(confirmOf(chosen), () => {
      chosen.forEach(({ key, choice, suggested }) => dispatch(suggestionAction(key, choice, suggested, character)));
      // The button leaves with the suggestion taken over, the focus stays at its place.
      actions.current?.focus();
    });

  return wrap(
    <ChoiceActions ref={actions} tabIndex={-1}>
      {[...new Set(offered.map(({ from }) => from))].map((from) => (
        <SuggestionButton
          key={from ?? ''}
          items={offered.filter((item) => item.from === from)}
          pack={pack}
          onApply={apply}
        />
      ))}
    </ChoiceActions>,
  );
}
