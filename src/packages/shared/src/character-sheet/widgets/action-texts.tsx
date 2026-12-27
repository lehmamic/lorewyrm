import { useLingui } from '@lingui/react/macro';
import { Star } from 'lucide-react';
import { Fragment } from 'react';

import { InfoPopover, VisuallyHidden } from '@lorewyrm/design-system';

import { EntryName } from '../../links/entry-name';
import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import type { ShownAction, ShownMark } from '../actions';
import { ExplainedNames, MarkStar, NameWithMarks } from './action-texts.styled';

function MarkOfName({ mark, name, self }: { mark: ShownMark; name: string; self?: string }) {
  const { t } = useLingui();
  const measures = useMeasures();
  const label = measures.text(mark.label);
  const starLabel = t`Mark of ${name}: ${label}`;

  return (
    <MarkStar>
      {'entry' in mark ? (
        <EntryName entryId={mark.entry} name={label}>
          <Star aria-hidden />
          <VisuallyHidden>{starLabel}</VisuallyHidden>
        </EntryName>
      ) : (
        <InfoPopover icon={<Star aria-hidden />} label={starLabel} title={label}>
          <PluginText self={self}>{measures.text(mark.description)}</PluginText>
        </InfoPopover>
      )}
    </MarkStar>
  );
}

export function ActionTitle({ action, nameId }: { action: ShownAction; nameId: string }) {
  const measures = useMeasures();
  const name = measures.text(action.name);

  return (
    <NameWithMarks>
      <span id={nameId}>{action.entry ? <EntryName entryId={action.entry}>{name}</EntryName> : name}</span>
      {action.marks.map((mark) => (
        <MarkOfName key={mark.label} mark={mark} name={name} self={action.entry ?? undefined} />
      ))}
    </NameWithMarks>
  );
}

function MarkName({ mark, self }: { mark: ShownMark; self?: string }) {
  const measures = useMeasures();
  const label = measures.text(mark.label);

  return (
    <ExplainedNames>
      {'entry' in mark ? (
        <EntryName entryId={mark.entry}>{label}</EntryName>
      ) : (
        <InfoPopover text={label} title={label}>
          <PluginText self={self}>{measures.text(mark.description)}</PluginText>
        </InfoPopover>
      )}
    </ExplainedNames>
  );
}

type ActionPropertyListProps = { action: ShownAction; isMeasured?: boolean };

export function ActionPropertyList({ action, isMeasured = false }: ActionPropertyListProps) {
  const measures = useMeasures();
  const self = action.entry ?? undefined;

  return (
    <>
      {action.properties && (
        <PluginText self={self}>{isMeasured ? action.properties : measures.text(action.properties)}</PluginText>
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
