import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Button, ControlSize, InfoPopover, PopoverClose } from '@lorewyrm/design-system';

import { useCompendiumPeek } from '../../compendium/compendium-peek-context';
import { EntryName } from '../../links/entry-name';
import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import type { ShownAction } from '../actions';
import { ActionPropertyList } from './action-texts';
import { ExplainedNames } from './action-texts.styled';
import { GeneralDetails, GeneralItem, GeneralLabel, GeneralLine, GeneralList } from './general-actions.styled';

function GeneralName({ action }: { action: ShownAction }) {
  const { t } = useLingui();
  const measures = useMeasures();
  const peek = useCompendiumPeek();
  const name = measures.text(action.name);
  const entry = action.entry;
  const hasProperties = action.properties !== null || action.marks.length > 0;

  if (!action.description && !action.range && !hasProperties) {
    return entry ? <EntryName entryId={entry}>{name}</EntryName> : name;
  }
  return (
    <InfoPopover text={name} title={name}>
      <GeneralDetails>
        {action.description && (
          <span>
            <PluginText self={entry ?? undefined}>{measures.text(action.description)}</PluginText>
          </span>
        )}
        {action.range && <span>{measures.text(action.range)}</span>}
        {hasProperties && (
          <span>
            <ActionPropertyList action={action} />
          </span>
        )}
        {entry && peek && (
          <PopoverClose asChild>
            <Button size={ControlSize.Small} aria-label={t`Details of ${name}`} onClick={() => peek.open(entry)}>
              {t`Details`}
            </Button>
          </PopoverClose>
        )}
      </GeneralDetails>
    </InfoPopover>
  );
}

export function GeneralActions({ actions }: { actions: ShownAction[] }) {
  const { t } = useLingui();
  const labelId = useId();

  return (
    <GeneralLine>
      <GeneralLabel id={labelId}>{t`Always available:`}</GeneralLabel>
      <GeneralList aria-labelledby={labelId}>
        {actions.map((action) => (
          <GeneralItem key={action.id}>
            <ExplainedNames>
              <GeneralName action={action} />
            </ExplainedNames>
          </GeneralItem>
        ))}
      </GeneralList>
    </GeneralLine>
  );
}
