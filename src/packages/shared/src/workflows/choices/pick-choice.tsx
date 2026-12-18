import { useLingui } from '@lingui/react/macro';

import { Button, ButtonVariant, Checkbox, ChoiceCard, ChoiceCardGroup, ControlSize } from '@dm-tool/design-system';
import { countRange } from '@dm-tool/system-api';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { SearchableList } from '../searchable-list';
import { offeredEntries } from '../workflow-entries';
import { ChoiceActions, ChoiceColumns, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';

type PickOption = { id: string; label: string };

function useOffered({ choice, pack }: ChoiceProps<'pick'>, picked: readonly string[]): PickOption[] {
  const localize = useLocalize();
  const find = useFindEntry(pack);

  if (choice.options) {
    return choice.options.map((option) => ({
      id: option.id,
      label: option.label ? localize(option.label) : option.id,
    }));
  }
  const offered = offeredEntries(pack, choice.from).map((entry) => ({ id: entry.id, label: localize(entry.name) }));
  const gone = picked.filter((id) => !offered.some((option) => option.id === id));
  return [
    ...offered,
    ...gone.map((id) => {
      const entry = find(id);
      return { id, label: entry ? localize(entry.name) : id };
    }),
  ];
}

export function PickChoice(props: ChoiceProps<'pick'>) {
  const { t } = useLingui();
  const { choice, choiceKey, label, selection, dispatch } = props;
  const picked = (choice.options ? selection?.options : selection?.entries) ?? [];
  const offered = useOffered(props, picked);
  const { min, max } = countRange(choice.count);
  const count = picked.length;

  const select = (ids: string[]) =>
    dispatch({
      type: 'choose',
      key: choiceKey,
      selection: ids.length === 0 ? null : choice.options ? { options: ids } : { entries: ids },
    });

  if (max === 1) {
    return (
      <>
        <SearchableList items={offered} label={label}>
          {(options) => (
            <ChoiceCardGroup aria-label={label} value={picked[0] ?? ''} onValueChange={(id) => select([id])}>
              {options.map((option) => (
                <ChoiceCard key={option.id} value={option.id} title={option.label} />
              ))}
            </ChoiceCardGroup>
          )}
        </SearchableList>
        {count > 0 && (min === 0 || choice.optional) && (
          <ChoiceActions>
            <Button variant={ButtonVariant.Ghost} size={ControlSize.Small} onClick={() => select([])}>
              {t`Clear the selection`}
            </Button>
          </ChoiceActions>
        )}
      </>
    );
  }

  return (
    <>
      <ChoiceHint aria-live="polite">
        {min === max ? t`${count} of ${max} chosen` : t`${count} chosen, ${min} to ${max} possible`}
      </ChoiceHint>
      <SearchableList items={offered} label={label}>
        {(options) => (
          <ChoiceColumns>
            {options.map((option) => {
              const isPicked = picked.includes(option.id);
              return (
                <Checkbox
                  key={option.id}
                  label={option.label}
                  checked={isPicked}
                  disabled={!isPicked && count >= max}
                  onCheckedChange={() =>
                    select(isPicked ? picked.filter((id) => id !== option.id) : [...picked, option.id])
                  }
                />
              );
            })}
          </ChoiceColumns>
        )}
      </SearchableList>
    </>
  );
}
