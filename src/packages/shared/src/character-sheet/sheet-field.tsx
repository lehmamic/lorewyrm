import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Badge, ConditionMonitor, DicePool, SlotGrid, Stat, Tag, Text, Tone } from '@dm-tool/design-system';
import {
  type CharacterDraft,
  type CharacterEntry,
  type FindEntry,
  type PluginPack,
  type RollDescription,
  type SheetField as SheetFieldData,
  sum,
  traceEntries,
} from '@dm-tool/system-api';

import { MarkdownText } from '../markdown/markdown-text';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { type Localize, useLocalize } from '../rule-engine/use-localize';
import { valueLabel } from '../rule-engine/value-label';
import { type BindSource, bindValue, boundKey, boundNumber } from './bind-value';
import { EntryList, EntryRow, FieldBlock, FieldLabel, RollList, RollRow, RollText, TagRow } from './sheet-field.styled';
import type { CharacterSheetData } from './use-character-sheet';
import { useRollPool } from './use-roll-pool';

const missing = '—';

type SheetFieldProps = {
  field: SheetFieldData;
  isDense?: boolean;
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  data: CharacterSheetData;
};

type WidgetProps = SheetFieldProps & { label: string; source: BindSource; find: FindEntry; localize: Localize };

function signed(value: number): string {
  return value < 0 ? `−${Math.abs(value)}` : `+${value}`;
}

function shownValue(path: string, source: BindSource): string {
  const bound = bindValue(path, source);
  return bound?.kind === 'value' ? String(bound.value) : missing;
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <FieldBlock>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </FieldBlock>
  );
}

function StatWidget({ field, label, source }: WidgetProps) {
  const modifier = field.widget === 'stat' ? boundNumber(`${field.bind}Modifier`, source) : null;

  return (
    <Stat
      label={label}
      value={shownValue(field.bind, source)}
      hint={modifier === null ? undefined : signed(modifier)}
    />
  );
}

function MonitorWidget({ field, label, source }: WidgetProps) {
  const { t } = useLingui();
  const value = boundNumber(field.bind, source);
  const max = boundNumber(field.max, source);

  if (value === null || max === null) {
    return <Stat label={label} value={value ?? missing} />;
  }
  return <ConditionMonitor label={label} value={value} max={max} valueLabel={t`${value} of ${max}`} />;
}

function slotItems(owner: CharacterEntry, slotId: string, { character, find, localize }: WidgetProps) {
  return [...character.entries, ...(owner.children ?? [])]
    .filter((owned) => owned.slot === slotId)
    .map((owned) => {
      const entry = find(owned.id);
      const quantity = owned.quantity ?? 1;
      const name = entry ? localize(entry.name) : owned.id;
      return {
        id: owned.id,
        name: quantity > 1 ? `${name} ×${quantity}` : name,
        size: (entry?.capacity?.size ?? 1) * quantity * (owned.rating ?? 1),
      };
    });
}

function SlotGridWidget(props: WidgetProps) {
  const { t } = useLingui();
  const { field, label, source, character, find, localize } = props;
  const bound = bindValue(field.bind, source);
  const slots = character.entries.flatMap((owned) => {
    const entry = find(owned.id);
    if (bound?.kind !== 'entries' || entry?.type !== bound.type) {
      return [];
    }
    return (entry.capacity?.slots ?? []).map((slot) => {
      const items = slotItems(owned, slot.id, props);
      const used = sum(items.map((item) => item.size));
      const size = slot.size;
      return {
        id: `${owned.id}-${slot.id}`,
        label: slot.label ? localize(slot.label) : localize(entry.name),
        size,
        items,
        usageLabel: t`${used} of ${size}`,
      };
    });
  });

  return slots.length > 0 ? (
    <SlotGrid label={label} slots={slots} />
  ) : (
    <Labelled label={label}>
      <Text>{missing}</Text>
    </Labelled>
  );
}

function PoolWidget({ field, label, source, pluginId, character }: WidgetProps) {
  const { t } = useLingui();
  const { result, isRolling, roll } = useRollPool(pluginId, character);
  const action = field.action;

  if (action?.type !== 'pool') {
    return null;
  }
  const count = Math.max(
    0,
    sum(action.pool.map((key) => boundNumber(`values.${key}`, source) ?? 0)) + (action.bonus ?? 0),
  );
  const { hitOn } = action;
  const hits = result?.successes ?? 0;

  return (
    <DicePool
      label={label}
      count={count}
      countLabel={t`${plural(count, { one: '# die', other: '# dice' })}`}
      rollLabel={t`Roll`}
      isRolling={isRolling}
      onRoll={() => void roll(action)}
      dice={result?.dice.map((die) => ({ value: die.value, isHit: hitOn !== undefined && die.value >= hitOn }))}
      resultLabel={result ? t`${plural(hits, { one: '# hit', other: '# hits' })}` : undefined}
    />
  );
}

function RollLine({ roll, label, isDense }: { roll: RollDescription; label: string; isDense?: boolean }) {
  return (
    <RollRow $isDense={isDense}>
      <span>{label}</span>
      <RollText>{roll.text}</RollText>
    </RollRow>
  );
}

function RollWidget({ field, isDense, label, data, localize }: WidgetProps) {
  if (field.roll) {
    const roll = data.rolls.find((candidate) => candidate.id === field.roll);
    const name = field.label ? localize(field.label) : (roll?.label ?? label);
    return <RollLine roll={roll ?? { id: field.roll, type: 'check', text: missing }} label={name} isDense={isDense} />;
  }
  return (
    <Labelled label={label}>
      <RollList>
        {data.rolls.map((roll) => (
          <li key={roll.id}>
            <RollLine roll={roll} label={roll.label ?? roll.id} />
          </li>
        ))}
      </RollList>
    </Labelled>
  );
}

function EntriesWidget({ field, label, source, character, find, localize }: WidgetProps) {
  const { t } = useLingui();
  const bound = bindValue(field.bind, source);
  const hidden = field.exceptRoles ?? [];
  const entries = traceEntries(character, find).flatMap(({ entry, sources }) =>
    entry &&
    bound?.kind === 'entries' &&
    entry.type === bound.type &&
    sources.some(({ role }) => role === undefined || !hidden.includes(role))
      ? [entry]
      : [],
  );

  return (
    <Labelled label={label}>
      {entries.length === 0 ? (
        <Text>{missing}</Text>
      ) : (
        <EntryList aria-label={label}>
          {entries.map((entry) => {
            const owned = character.entries.find((candidate) => candidate.id === entry.id);
            return (
              <EntryRow key={entry.id}>
                {localize(entry.name)}
                {owned?.quantity !== undefined && owned.quantity > 1 && <span>×{owned.quantity}</span>}
                {owned?.as === 'equipped' && <Badge tone={Tone.Accent}>{t`Equipped`}</Badge>}
              </EntryRow>
            );
          })}
        </EntryList>
      )}
    </Labelled>
  );
}

function TagsWidget({ field, label, source }: WidgetProps) {
  const bound = bindValue(field.bind, source);
  const tags = bound?.kind === 'tags' ? bound.tags : [];

  return (
    <Labelled label={label}>
      {tags.length === 0 ? (
        <Text>{missing}</Text>
      ) : (
        <TagRow>
          {tags.map((tag) => (
            <Tag key={tag}>{tag}</Tag>
          ))}
        </TagRow>
      )}
    </Labelled>
  );
}

function textOf({ field, source, pack, localize }: WidgetProps): string {
  const text = shownValue(field.bind, source);
  const detail = (pack.workflows ?? [])
    .flatMap(({ steps }) => steps.flatMap((step) => step.fields ?? []))
    .find(({ id }) => field.bind === `data.details.${id}`);
  const option = detail?.options?.find(({ id }) => id === text);
  return option ? localize(option.label) : text;
}

function TextWidget(props: WidgetProps) {
  const { field, label } = props;
  const text = textOf(props);

  return (
    <Labelled label={label}>
      {field.widget === 'markdown' ? <MarkdownText>{text}</MarkdownText> : <Text>{text}</Text>}
    </Labelled>
  );
}

const widgets: Partial<Record<string, (props: WidgetProps) => ReactNode>> = {
  number: StatWidget,
  stat: StatWidget,
  resource: StatWidget,
  track: MonitorWidget,
  'condition-monitor': MonitorWidget,
  'slot-grid': SlotGridWidget,
  'pool-roller': PoolWidget,
  roll: RollWidget,
  entries: EntriesWidget,
  tags: TagsWidget,
  text: TextWidget,
  markdown: TextWidget,
} satisfies Record<SheetFieldData['widget'], (props: WidgetProps) => ReactNode>;

export function SheetField(props: SheetFieldProps) {
  const { field, pack, character, data } = props;
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const Widget = widgets[field.widget];

  if (!Widget) {
    return null;
  }
  return (
    <Widget
      {...props}
      label={field.label ? localize(field.label) : valueLabel(pack, boundKey(field.bind), localize)}
      source={{ character, stats: data.stats }}
      find={find}
      localize={localize}
    />
  );
}
