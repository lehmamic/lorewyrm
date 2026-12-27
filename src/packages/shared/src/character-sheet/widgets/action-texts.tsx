import { useLingui } from '@lingui/react/macro';
import { Star } from 'lucide-react';
import { Fragment } from 'react';

import { InfoPopover, VisuallyHidden } from '@lorewyrm/design-system';

import { EntryName } from '../../links/entry-name';
import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import { type ShownAction, type ShownMark, type StarredMark, starredMarks } from '../actions';
import { MarkStar, NameWithMarks } from './action-texts.styled';

function MarkOfName({ mark, name }: { mark: StarredMark; name: string }) {
  const { t } = useLingui();
  const measures = useMeasures();
  const label = measures.text(mark.label);

  return (
    <MarkStar>
      <EntryName entryId={mark.entry} name={label}>
        <Star aria-hidden />
        <VisuallyHidden>{t`Mark of ${name}: ${label}`}</VisuallyHidden>
      </EntryName>
    </MarkStar>
  );
}

type ActionTitleProps = { action: ShownAction; nameId: string; isEntryRow?: boolean };

export function ActionTitle({ action, nameId, isEntryRow = false }: ActionTitleProps) {
  const measures = useMeasures();
  const name = measures.text(action.name);

  return (
    <NameWithMarks>
      <span id={nameId}>{action.entry ? <EntryName entryId={action.entry}>{name}</EntryName> : name}</span>
      {starredMarks(action, isEntryRow).map((mark) => (
        <MarkOfName key={mark.label} mark={mark} name={name} />
      ))}
    </NameWithMarks>
  );
}

function MarkName({ mark, self }: { mark: ShownMark; self?: string }) {
  const measures = useMeasures();
  const label = measures.text(mark.label);

  return 'entry' in mark ? (
    <EntryName entryId={mark.entry}>{label}</EntryName>
  ) : (
    <InfoPopover text={label} title={label}>
      <PluginText self={self}>{measures.text(mark.description)}</PluginText>
    </InfoPopover>
  );
}

type ActionPropertyListProps = { action: ShownAction; isMeasured?: boolean };

export function ActionPropertyList({ action, isMeasured = false }: ActionPropertyListProps) {
  const measures = useMeasures();
  const self = action.entry ?? undefined;

  return (
    <>
      {action.properties && (
        <PluginText self={self} isTermList>
          {isMeasured ? action.properties : measures.text(action.properties)}
        </PluginText>
      )}
      {action.marks.map((mark, index) => (
        <Fragment key={mark.label}>
          {(index > 0 || action.properties !== null) && ', '}
          <MarkName mark={mark} self={self} />
        </Fragment>
      ))}
    </>
  );
}
