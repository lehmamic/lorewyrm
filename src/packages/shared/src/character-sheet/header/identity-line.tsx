import { Fragment, type ReactNode, useId } from 'react';

import { Heading, HeadingSize, TextSize, VisuallyHidden } from '@lorewyrm/design-system';
import type { SheetField, SheetSection } from '@lorewyrm/plugin-api';

import { PluginText } from '../../links/plugin-text';
import { entryPart } from '../../links/text-part';
import { TextParts } from '../../links/text-parts';
import { useMeasures } from '../../measures/use-measures';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { useValueEntry, ValueName } from '../../rule-engine/value-name';
import { bindValue, boundKey } from '../bind-value';
import { boundText } from '../bound-text';
import { isPlayerText } from '../detail-text';
import { shownEntries, shownFields } from '../sheet-content';
import type { SheetContext, SheetSectionLevel } from '../sheet-section';
import { IdentityRoot, IdentityText } from './sheet-head.styled';

type IdentityLineProps = SheetContext & { section: SheetSection; level?: SheetSectionLevel; emptyText?: string };

export function IdentityLine({ section, level, emptyText, pack, character, data }: IdentityLineProps) {
  const headingId = useId();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const entryOf = useValueEntry(pack);
  const content = { character, data, find };
  const source = { character, stats: data.stats };

  const itemsOf = (field: SheetField): { key: string; shown: ReactNode }[] => {
    if (field.widget === 'entries') {
      return shownEntries(field, content).map(({ id }) => ({
        key: `${field.id} ${id}`,
        shown: <TextParts parts={[entryPart(id, find, localize)]} />,
      }));
    }
    const bound = bindValue(field.bind, source);
    const value = boundText(field, bound, pack, localize);
    if (!value?.trim()) {
      return [];
    }
    if (isPlayerText(field.bind)) {
      return [{ key: field.id, shown: value }];
    }
    const valueKey = boundKey(field.bind);
    const label = field.label ? localize(field.label) : valueLabel(pack, valueKey, localize);
    const measured = measures.labelled({ label, value });
    if (field.widget === 'number' && entryOf(valueKey)) {
      const shown = (
        <>
          <ValueName pack={pack} valueKey={valueKey} isInText>
            {measured.label}
          </ValueName>{' '}
          <PluginText>{measured.value}</PluginText>
        </>
      );
      return [{ key: field.id, shown }];
    }
    const text = field.widget === 'number' ? `${measured.label} ${measured.value}` : measured.value;
    return [{ key: field.id, shown: <PluginText>{text}</PluginText> }];
  };
  const items = shownFields(section.fields, content).flatMap(itemsOf);

  if (items.length === 0 && emptyText === undefined) {
    return null;
  }
  return (
    <IdentityRoot
      aria-labelledby={level ? headingId : undefined}
      aria-label={level ? undefined : localize(section.label)}
    >
      {level && (
        <VisuallyHidden asChild>
          <Heading level={level} size={HeadingSize.Small} id={headingId}>
            {localize(section.label)}
          </Heading>
        </VisuallyHidden>
      )}
      <IdentityText size={TextSize.Large}>
        {items.length === 0 && emptyText}
        {items.map(({ key, shown }, position) => (
          <Fragment key={key}>
            {position > 0 && ' · '}
            {shown}
          </Fragment>
        ))}
      </IdentityText>
    </IdentityRoot>
  );
}
