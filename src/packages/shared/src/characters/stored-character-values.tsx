import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Heading,
  HeadingSize,
} from '@lorewyrm/design-system';
import type { DerivedStats, Inventory, PluginPack, RollDescription } from '@lorewyrm/plugin-api';

import { ConditionMarks } from '../character-sheet/condition-marks';
import { itemStateOf, statesOn } from '../character-sheet/item-states';
import { noteGroupOf } from '../character-sheet/notes';
import { isImpossible } from '../character-sheet/roll-circumstance';
import { conditionFieldOf, useConditionCatalog } from '../character-sheet/use-condition-catalog';
import { EntryName } from '../links/entry-name';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { noteParts } from '../links/note-parts';
import { partsText } from '../links/text-part';
import { MarkdownText } from '../markdown/markdown-text';
import { useMeasures } from '../measures/use-measures';
import { PageSection } from '../pages/page';
import { packWithValuesOf } from '../rule-engine/pack-values';
import { packOf } from '../rule-engine/parse-pack';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { useQuietPluginSource } from '../rule-engine/use-plugin-source';
import { valueLabel } from '../rule-engine/value-label';
import type { storedCharacterValues_character$key } from './__generated__/storedCharacterValues_character.graphql';
import { CharacterRulesScope } from './character-rules-scope';
import { parsePlay } from './use-character-play';

type StoredValue = { key: string; label: ReactNode; text: string };

const emptyPack: PluginPack = { entries: [] };

function StoredSection({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();

  return (
    <PageSection aria-labelledby={headingId}>
      <Heading level={2} size={HeadingSize.Small} id={headingId}>
        {title}
      </Heading>
      {children}
    </PageSection>
  );
}

function StoredValues({ title, values }: { title: string; values: readonly StoredValue[] }) {
  return (
    values.length > 0 && (
      <StoredSection title={title}>
        <DescriptionList>
          {values.map(({ key, label, text }) => (
            <DescriptionItem key={key}>
              <DescriptionTerm>{label}</DescriptionTerm>
              <DescriptionDetails>{text}</DescriptionDetails>
            </DescriptionItem>
          ))}
        </DescriptionList>
      </StoredSection>
    )
  );
}

type StoredBelongingsProps = {
  inventory: Inventory;
  conditions: Readonly<Record<string, number>>;
  pack: PluginPack;
};

function StoredBelongings({ inventory, conditions, pack }: StoredBelongingsProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const catalog = useConditionCatalog(pack, conditionFieldOf(pack));
  const items = Object.entries(inventory);
  const active = Object.entries(conditions).map(([entryId, level]) => ({ entryId, level }));
  useLoadRuleEntries([
    ...items.flatMap(([, item]) => ('entry' in item ? [item.entry] : [])),
    ...active.map(({ entryId }) => entryId),
  ]);
  const nameOf = (entryId: string) => {
    const entry = find(entryId);
    return entry ? localize(entry.name) : entryId;
  };
  const state = itemStateOf(pack);
  const stateName = (id: string) => (state?.id === id ? measures.text(localize(state.label)) : id);

  return (
    <>
      {active.length > 0 && (
        <StoredSection title={t`Saved conditions`}>
          <ConditionMarks label={t`Saved conditions`} active={active} catalog={catalog} explains />
        </StoredSection>
      )}
      <StoredValues
        title={t`Saved inventory`}
        values={items.map(([key, item]) => ({
          key,
          label: 'name' in item ? item.name : <EntryName entryId={item.entry}>{nameOf(item.entry)}</EntryName>,
          text: [
            `×${item.quantity}`,
            'equipped' in item && item.equipped && t`Equipped`,
            ...statesOn(item).map(stateName),
            item.note,
          ]
            .filter(Boolean)
            .join(' · '),
        }))}
      />
    </>
  );
}

export function StoredCharacterValues({ character: characterRef }: { character: storedCharacterValues_character$key }) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const { id, ruleSystem, currentCampaign, viewerIsOwner, play, calculation } = useFragment(
    graphql`
      fragment storedCharacterValues_character on Character {
        id
        ruleSystem {
          id
        }
        currentCampaign {
          campaignId
          viewerCanOpen
        }
        viewerIsOwner
        play
        calculation {
          pluginVersion
          stats
          rolls(locale: $locale)
        }
      }
    `,
    characterRef,
  );
  const source = useQuietPluginSource(calculation && { systemId: ruleSystem.id, version: calculation.pluginVersion });
  const plain = useMemo(() => packOf(source ?? null), [source]);
  // Why: the character has no rulePlugin here when the client is too old for it, the source of its calculation does.
  const pack = plain && packWithValuesOf(plain, source?.packValues);
  const { stats, rolls } = useMemo(
    () => ({
      stats: calculation ? (JSON.parse(calculation.stats) as DerivedStats) : null,
      rolls: calculation?.rolls ? (JSON.parse(calculation.rolls) as RollDescription[]) : [],
    }),
    [calculation],
  );

  const labelOf = (key: string) => (pack ? valueLabel(pack, key, localize) : key);
  const noteFields = pack?.sheet?.sections.flatMap(({ fields }) => fields.filter(({ widget }) => widget === 'notes'));
  const noteGroupName = (group: string) => {
    const label = noteFields?.find((field) => noteGroupOf(field) === group)?.label;
    return label ? measures.text(localize(label)) : group;
  };
  const {
    used = {},
    values: tracked = {},
    conditions = {},
    inventory = stats?.inventory ?? {},
    notes,
    noteGroups = {},
  } = parsePlay(play);
  const resources = Object.entries(stats?.resources ?? {}).map(([key, { max, note }]) => {
    const left = Math.max(0, max - (used[key] ?? 0));
    const noted = note && partsText(noteParts(note, localize, measures.text));
    return { key, label: labelOf(key), text: [t`${left} of ${max}`, noted].filter(Boolean).join(' · ') };
  });
  const storedValue = (key: string, value: string): StoredValue => {
    const shown = measures.labelled({ label: labelOf(key), value });
    return { key, label: shown.label, text: shown.value };
  };
  const values = [
    ...Object.entries(stats?.values ?? {}).map(([key, value]) => storedValue(key, String(value))),
    ...Object.entries(stats?.texts ?? {}).map(([key, text]) => storedValue(key, localize(text))),
  ];

  return (
    <CharacterRulesScope
      systemId={ruleSystem.id}
      campaign={currentCampaign}
      viewerIsOwner={viewerIsOwner}
      pack={pack ?? emptyPack}
      pluginId={null}
      replacedEntries={[]}
    >
      <LinkScope self={{ kind: LinkKind.Character, id }}>
        {notes && (
          <StoredSection title={t`Saved notes`}>
            <MarkdownText>{notes}</MarkdownText>
          </StoredSection>
        )}
        {Object.entries(noteGroups).map(([group, text]) => (
          <StoredSection key={group} title={noteGroupName(group)}>
            <MarkdownText>{text}</MarkdownText>
          </StoredSection>
        ))}
      </LinkScope>
      <StoredValues
        title={t`Saved tracked values`}
        values={Object.entries(tracked).map(([key, value]) => storedValue(key, String(value)))}
      />
      <StoredBelongings inventory={inventory} conditions={conditions} pack={pack ?? emptyPack} />
      <StoredValues title={t`Saved resources`} values={resources} />
      <StoredValues title={t`Saved values`} values={values} />
      <StoredValues
        title={t`Saved rolls`}
        values={rolls.map(({ id, label, text, damage = [], circumstance }) => {
          const hint = circumstance && `${circumstance.label}: ${measures.text(circumstance.reason)}`;
          const dice = isImpossible(circumstance) ? [] : [text, ...damage.map((part) => part.text)];
          return { key: id, label: label ?? id, text: [...dice, hint].filter(Boolean).join(' · ') };
        })}
      />
    </CharacterRulesScope>
  );
}
