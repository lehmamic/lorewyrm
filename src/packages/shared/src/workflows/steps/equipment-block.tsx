import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { EntryName } from '../../links/entry-name';
import { useMeasures } from '../../measures/use-measures';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { ChoiceField } from '../choices/choice-field';
import type { EquipmentBlock } from '../equipment-blocks';
import { choiceError } from '../issues';
import { packageContents } from '../package-contents';
import { EquipmentSection, NestedChoices } from './equipment-step.styled';
import type { StepProps } from './step-props';

type EquipmentBlockViewProps = Pick<
  StepProps,
  'state' | 'options' | 'issues' | 'pack' | 'pluginId' | 'sheet' | 'dispatch'
> & { block: EquipmentBlock; offeredKeys: ReadonlySet<string> };

export function EquipmentBlockView(props: EquipmentBlockViewProps) {
  const { block, offeredKeys, state, options, issues, pack, pluginId, sheet, dispatch } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const headingId = useId();
  const { character } = state;
  const owner = block.ownerId ? find(block.ownerId) : null;
  const title = owner ? localize(owner.name) : undefined;
  const shared = { character, pack, pluginId, sheet, dispatch, title };

  return (
    <EquipmentSection aria-labelledby={owner ? headingId : undefined}>
      {owner && (
        <Heading level={3} size={HeadingSize.Medium} id={headingId}>
          <EntryName entryId={owner.id}>{title}</EntryName>
        </Heading>
      )}
      {block.choices.map(({ open, nestedByOption }) => (
        <ChoiceField
          key={open.key}
          open={open}
          state={options.states?.[open.key]}
          error={choiceError(issues, open.key)}
          {...shared}
          packages={{
            contents: (option) =>
              packageContents(option, {
                ownerKey: open.key,
                isPicked: character.choices[open.key]?.options?.includes(option.id) === true,
                offeredKeys,
                character,
                find,
                localize,
                measures,
                asAlreadyChosen: (label) => t`${label} (as already chosen)`,
              }),
            nested: (optionId) =>
              nestedByOption.has(optionId) && (
                <NestedChoices>
                  {nestedByOption.get(optionId)!.map((inner) => (
                    <ChoiceField
                      key={inner.key}
                      open={inner}
                      state={options.states?.[inner.key]}
                      error={choiceError(issues, inner.key)}
                      {...shared}
                    />
                  ))}
                </NestedChoices>
              ),
          }}
        />
      ))}
    </EquipmentSection>
  );
}
