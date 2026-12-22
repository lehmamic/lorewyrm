import { ChoiceCard, ChoiceCardGroup } from '@lorewyrm/design-system';

import { EntryDetailsButton } from './entry-details-button';
import { OptionRow } from './option-row.styled';
import { SearchableList } from './searchable-list';
import type { StepOption } from './step-option';

type OptionCardsProps = {
  label: string;
  options: StepOption[];
  value: string | undefined;
  onSelect: (id: string) => void;
};

export function OptionCards({ label, options, value, onSelect }: OptionCardsProps) {
  return (
    <SearchableList items={options} label={label}>
      {(found) => (
        <ChoiceCardGroup aria-label={label} value={value ?? ''} onValueChange={onSelect}>
          {found.map((option) => (
            <OptionRow key={option.id}>
              <ChoiceCard
                value={option.id}
                title={option.label}
                description={option.description}
                image={option.image}
              />
              {option.hasDetails && <EntryDetailsButton entryId={option.id} name={option.label} />}
            </OptionRow>
          ))}
        </ChoiceCardGroup>
      )}
    </SearchableList>
  );
}
