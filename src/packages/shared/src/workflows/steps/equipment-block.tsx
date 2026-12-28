import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { EntryName } from '../../links/entry-name';
import { useMeasures } from '../../measures/use-measures';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { ChoiceField } from '../choices/choice-field';
import type { BlockChoice, EquipmentBlock } from '../equipment-blocks';
import { choiceError } from '../issues';
import { packageContents } from '../package-contents';
import { EquipmentSection, NestedChoices } from './equipment-step.styled';
import type { StepProps } from './step-props';

type AskingProps = Pick<StepProps, 'state' | 'options' | 'issues' | 'pack' | 'pluginId' | 'sheet' | 'dispatch'> & {
  offeredKeys: ReadonlySet<string> | null;
};

function PackageChoice({ asked, title, ...props }: AskingProps & { asked: BlockChoice; title: string | undefined }) {
  const { offeredKeys, state, options, issues, pack, pluginId, sheet, dispatch } = props;
  const { open, nestedByOption } = asked;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const { character } = state;
  const nested = (optionId: string) => {
    const inner = nestedByOption.get(optionId);
    return (
      inner && (
        <NestedChoices>
          {inner.map((one) => (
            <PackageChoice key={one.open.key} asked={one} title={title} {...props} />
          ))}
        </NestedChoices>
      )
    );
  };

  return (
    <ChoiceField
      open={open}
      state={options.states?.[open.key]}
      error={choiceError(issues, open.key)}
      character={character}
      pack={pack}
      pluginId={pluginId}
      sheet={sheet}
      dispatch={dispatch}
      title={title}
      packages={{
        contents: (option) =>
          packageContents(option, {
            ownerKey: open.key,
            isPicked: character.choices[open.key]?.options?.includes(option.id) === true,
            offeredKeys,
            character,
            pack,
            find,
            localize,
            measures,
            asChosenElsewhere: (label) => t`${label} (you choose this elsewhere)`,
          }),
        nested,
      }}
    />
  );
}

export function EquipmentBlockView({ block, ...props }: AskingProps & { block: EquipmentBlock }) {
  const localize = useLocalize();
  const find = useFindEntry(props.pack);
  const headingId = useId();
  const owner = block.ownerId ? find(block.ownerId) : null;
  const title = owner ? localize(owner.name) : undefined;

  return (
    <EquipmentSection aria-labelledby={owner ? headingId : undefined}>
      {owner && (
        <Heading level={3} size={HeadingSize.Medium} id={headingId}>
          <EntryName entryId={owner.id}>{title}</EntryName>
        </Heading>
      )}
      {block.choices.map((asked) => (
        <PackageChoice key={asked.open.key} asked={asked} title={title} {...props} />
      ))}
    </EquipmentSection>
  );
}
