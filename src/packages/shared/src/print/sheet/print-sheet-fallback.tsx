import { useLingui } from '@lingui/react/macro';

import { MarkdownView } from '@lorewyrm/design-system';
import { type SheetField, type SheetSection, sum } from '@lorewyrm/plugin-api';

import { bindValue, boundKey, boundNumber } from '../../character-sheet/bind-value';
import { isPlayerText } from '../../character-sheet/detail-text';
import { noteGroupOf } from '../../character-sheet/notes';
import { rollValue } from '../../character-sheet/roll-circumstance';
import { shownFields, shownResources, shownValues } from '../../character-sheet/sheet-content';
import { signed } from '../../character-sheet/signed';
import { noteParts } from '../../links/note-parts';
import { partsText } from '../../links/text-part';
import { valueLabel } from '../../rule-engine/value-label';
import { PrintReady } from '../print-document-context';
import { plainMarkdown } from '../print-markdown';
import { PrintAttacks } from './print-attacks';
import { PrintCircumstances } from './print-circumstances';
import {
  actionItems,
  entryItems,
  fieldText,
  inventoryItems,
  printedAttacks,
  printedRolls,
  type PrintSheetContent,
} from './print-content';
import { PrintListText } from './print-list';
import {
  PrintFallbackAction,
  PrintFallbackFact,
  PrintFallbackFacts,
  PrintFallbackList,
  PrintFallbackRoot,
  PrintFallbackSection,
  PrintFallbackSectionTitle,
  PrintFallbackTitle,
} from './print-sheet.styled';

type Fact = { key: string; label: string; text: string; note?: string };

const blockWidgets: readonly SheetField['widget'][] = ['notes', 'attacks', 'actions'];
const trackedWidgets: readonly SheetField['widget'][] = ['conditions', 'experience', 'toggle'];
const attackRowHeight = 18;

function labelOf(field: SheetField, { pack, localize }: PrintSheetContent): string {
  return field.label ? localize(field.label) : valueLabel(pack, boundKey(field.bind), localize);
}

function slotFacts(field: SheetField, content: PrintSheetContent): Fact[] {
  const { character, find, localize } = content;
  return entriesOfSlotGrid(field, content).flatMap((owned) => {
    const entry = find(owned.id);
    return (entry?.capacity?.slots ?? []).map((slot) => ({
      key: `${owned.id}-${slot.id}`,
      label: localize(slot.label ?? entry!.name),
      text: [...character.entries, ...(owned.children ?? [])]
        .filter((item) => item.slot === slot.id)
        .map((item) => {
          const name = localize(find(item.id)?.name ?? { en: item.id });
          return (item.quantity ?? 1) > 1 ? `${name} ×${item.quantity}` : name;
        })
        .join(', '),
    }));
  });
}

function entriesOfSlotGrid(field: SheetField, { character, data, find }: PrintSheetContent) {
  const bound = bindValue(field.bind, { character, stats: data.stats });
  return bound?.kind === 'entries' ? character.entries.filter(({ id }) => find(id)?.type === bound.type) : [];
}

function factsOf(field: SheetField, content: PrintSheetContent): Fact[] {
  const { character, data, pack, localize } = content;
  const source = { character, stats: data.stats };
  const label = labelOf(field, content);
  const fact = (text: string | null): Fact[] => [{ key: field.id, label, text: text ?? '' }];

  switch (field.widget) {
    case 'resource-list':
    case 'hit-points':
      return shownResources(field, content).map(({ key, max, note }) => ({
        key,
        label: valueLabel(pack, key, localize),
        text: String(max),
        note: note && partsText(noteParts(note, localize, content.measures.text)),
      }));
    case 'value-list':
      return shownValues(field, content).map(({ key, value }) => ({
        key,
        label: valueLabel(pack, key, localize),
        text: field.flags ? '' : String(value),
      }));
    case 'tags': {
      const bound = bindValue(field.bind, source);
      return fact(bound?.kind === 'tags' ? bound.tags.join(', ') : null);
    }
    case 'slot-grid':
      return slotFacts(field, content);
    case 'pool-roller': {
      const { action } = field;
      return action?.type === 'pool'
        ? fact(String(sum(action.pool.map((key) => boundNumber(`values.${key}`, source) ?? 0)) + (action.bonus ?? 0)))
        : [];
    }
    case 'roll':
      return field.action ? [] : fact(fieldText(field, content));
    case 'ability': {
      const modifier = boundNumber(`${field.bind}Modifier`, source);
      const rolls = (field.rolls ?? []).flatMap((id) => data.rolls.find((roll) => roll.id === id) ?? []);
      const score = boundNumber(field.bind, source) ?? '';
      return [
        { key: field.id, label, text: modifier === null ? String(score) : `${signed(modifier)} (${score})` },
        ...rolls.map((roll) => ({
          key: roll.id,
          label: roll.label ?? roll.id,
          text: [rollValue(roll), roll.circumstance?.short].filter(Boolean).join(' '),
        })),
      ];
    }
    default:
      return fact(fieldText(field, content));
  }
}

function FallbackField({ field, content }: { field: SheetField; content: PrintSheetContent }) {
  const { t } = useLingui();
  const label = labelOf(field, content);

  if (field.widget === 'notes') {
    return <MarkdownView components={plainMarkdown}>{content.character.play?.notes ?? ''}</MarkdownView>;
  }
  if (field.widget === 'attacks') {
    return <PrintAttacks label={label} attacks={printedAttacks(content)} rowHeight={attackRowHeight} />;
  }
  if (field.widget === 'actions') {
    return (
      <PrintFallbackList aria-label={field.label ? label : t`Actions`}>
        {actionItems(content).map((item) => (
          <PrintFallbackAction key={item.key}>
            <PrintListText item={item} />
          </PrintFallbackAction>
        ))}
      </PrintFallbackList>
    );
  }
  if (field.widget === 'entries' || field.widget === 'inventory') {
    const items =
      field.widget === 'inventory'
        ? inventoryItems(content)
        : entryItems(
            { kind: 'entries', bind: field.bind, roles: field.roles, exceptRoles: field.exceptRoles, from: field.from },
            content,
          );
    return (
      <PrintFallbackFact>
        <dt>{label}</dt>
        <dd>
          <PrintFallbackList>
            {items.map((item) => (
              <li key={item.key}>
                <PrintListText item={item} />
              </li>
            ))}
          </PrintFallbackList>
        </dd>
      </PrintFallbackFact>
    );
  }
  return factsOf(field, content).map(({ key, note, ...fact }) => {
    const original = { label: fact.label, value: fact.text };
    const { label, value } = isPlayerText(field.bind) ? original : content.measures.labelled(original);
    return (
      <PrintFallbackFact key={key}>
        <dt>{label}</dt>
        <dd>{[value, note].filter(Boolean).join(' · ')}</dd>
      </PrintFallbackFact>
    );
  });
}

export function PrintSheetFallback({
  sections,
  content,
}: {
  sections: readonly SheetSection[];
  content: PrintSheetContent;
}) {
  const { t } = useLingui();
  const { localize, name } = content;
  const shown = sections
    .map((section) => ({
      ...section,
      fields: shownFields(section.fields, content).filter(
        (field) =>
          field.widget !== 'aliases' &&
          !trackedWidgets.includes(field.widget) &&
          (field.widget !== 'notes' || noteGroupOf(field) === null),
      ),
    }))
    .filter(({ fields }) => fields.length > 0);

  return (
    <PrintFallbackRoot aria-label={t`Character sheet`}>
      <PrintFallbackTitle>{name}</PrintFallbackTitle>
      {shown.map((section) => {
        const isList = section.fields.every(({ widget }) => !blockWidgets.includes(widget));
        const fields = section.fields.map((field) => <FallbackField key={field.id} field={field} content={content} />);
        return (
          <PrintFallbackSection key={section.id}>
            <PrintFallbackSectionTitle>{localize(section.label)}</PrintFallbackSectionTitle>
            {isList ? <PrintFallbackFacts>{fields}</PrintFallbackFacts> : fields}
          </PrintFallbackSection>
        );
      })}
      <PrintCircumstances
        rolls={printedRolls(
          shown.flatMap(({ fields }) => fields.map(({ widget, rolls }) => ({ kind: widget, rolls }))),
          content,
        )}
      />
      <PrintReady title={name} />
    </PrintFallbackRoot>
  );
}
