import { useId } from 'react';

import { Heading, HeadingSize, Text, TextSize, VisuallyHidden } from '@lorewyrm/design-system';
import type { SheetField, SheetSection } from '@lorewyrm/plugin-api';

import { useMeasures } from '../../measures/use-measures';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { bindValue, boundKey } from '../bind-value';
import { boundText } from '../bound-text';
import { isPlayerText } from '../detail-text';
import { shownEntries, shownFields } from '../sheet-content';
import type { SheetContext, SheetSectionLevel } from '../sheet-section';
import { IdentityRoot } from './character-header.styled';

type IdentityLineProps = SheetContext & { section: SheetSection; level: SheetSectionLevel };

export function IdentityLine({ section, level, pack, character, data }: IdentityLineProps) {
  const headingId = useId();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const content = { character, data, find };
  const source = { character, stats: data.stats };

  const partsOf = (field: SheetField): string[] => {
    if (field.widget === 'entries') {
      return shownEntries(field, content).map(({ id, entry }) => (entry ? localize(entry.name) : id));
    }
    const bound = bindValue(field.bind, source);
    const value = boundText(field, bound, pack, localize);
    if (!value?.trim()) {
      return [];
    }
    const label = field.label ? localize(field.label) : valueLabel(pack, boundKey(field.bind), localize);
    const shown = isPlayerText(field.bind) ? { label, value } : measures.labelled({ label, value });
    return [field.widget === 'number' ? `${shown.label} ${shown.value}` : shown.value];
  };
  const line = shownFields(section.fields, content).flatMap(partsOf).join(' · ');

  if (!line) {
    return null;
  }
  return (
    <IdentityRoot aria-labelledby={headingId}>
      <VisuallyHidden asChild>
        <Heading level={level} size={HeadingSize.Small} id={headingId}>
          {localize(section.label)}
        </Heading>
      </VisuallyHidden>
      <Text size={TextSize.Large}>{line}</Text>
    </IdentityRoot>
  );
}
