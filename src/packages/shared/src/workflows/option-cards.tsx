import { ChoiceCard, ChoiceCardGroup } from '@lorewyrm/design-system';

import { EntryName } from '../links/entry-name';
import { TextParts } from '../links/text-parts';
import { ChoiceColumns } from './choices/choice-field.styled';
import { EntryDetailsButton } from './entry-details-button';
import { OptionGroups } from './option-groups';
import { CardSections, OptionRow } from './option-row.styled';
import { SearchableList } from './searchable-list';
import type { StepOption } from './step-option';
import { useOptionConfirmation } from './use-option-confirmation';

type OptionCardsProps = {
  label: string;
  options: StepOption[];
  value: string | undefined;
  onSelect: (id: string) => void;
};

export function OptionName({ option: { entryId, label } }: { option: Pick<StepOption, 'entryId' | 'label'> }) {
  return entryId ? (
    <EntryName entryId={entryId} as="label">
      {label}
    </EntryName>
  ) : (
    label
  );
}

function Card({ option }: { option: StepOption }) {
  return (
    <OptionRow>
      <ChoiceCard
        value={option.id}
        title={<OptionName option={option} />}
        description={option.description && <TextParts parts={option.description} self={option.entryId} />}
        image={option.image}
        lockedReason={option.lockedReason}
        choosesOnFocus={!option.confirm}
      />
      {option.entryId && <EntryDetailsButton entryId={option.entryId} name={option.label} />}
    </OptionRow>
  );
}

export function OptionCards({ label, options, value, onSelect }: OptionCardsProps) {
  const { ask, wrap } = useOptionConfirmation();
  const select = (id: string) => ask(options.find((option) => option.id === id)?.confirm, () => onSelect(id));
  const cards = (shown: StepOption[]) => shown.map((option) => <Card key={option.id} option={option} />);

  return wrap(
    <SearchableList items={options} label={label}>
      {(found) => (
        <ChoiceCardGroup aria-label={label} value={value ?? ''} onValueChange={select}>
          {found.some(({ group }) => group) ? (
            <CardSections>
              <OptionGroups options={found} label={label} picked={value ? [value] : []}>
                {(shown) => <ChoiceColumns>{cards(shown)}</ChoiceColumns>}
              </OptionGroups>
            </CardSections>
          ) : (
            cards(found)
          )}
        </ChoiceCardGroup>
      )}
    </SearchableList>,
  );
}
