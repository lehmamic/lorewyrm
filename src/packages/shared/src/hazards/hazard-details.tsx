import { useLingui } from '@lingui/react/macro';
import { ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { Field, Select, Spinner, Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { HazardAnswer, HazardRequest } from '@lorewyrm/plugin-api';

import { useBookArguments } from '../compendium/book-scope';
import { CompendiumEntryView } from '../compendium/compendium-entry-view';
import { parseRolls } from '../compendium/entry-rolls-data';
import { parseEntryTypeDefinition } from '../compendium/parse-entry-type-definition';
import { parseJson } from '../compendium/parse-json';
import { useEntryTypeLabels } from '../compendium/use-entry-type-labels';
import { useLocale } from '../i18n/locale-provider';
import { LinkScopeKind } from '../links/can-link';
import { LinkScope } from '../links/link-scope';
import { EdgeToEdgeDisplayContext } from '../plugin-display/plugin-display-context';
import { QueryBoundary } from '../relay/query-boundary';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import type { hazardDetailsQuery } from './__generated__/hazardDetailsQuery.graphql';
import { HazardBody, HazardLevel, HazardToggle } from './hazard.styled';
import type { PartyMember } from './hazard-row';
import type { LoadedHazardRules } from './hazard-rules';
import { useHazardView } from './use-hazard-view';

function useHazardEntry(entryId: string, campaignId: string) {
  const { locale } = useLocale();
  const books = useBookArguments();
  const data = useLazyLoadQuery<hazardDetailsQuery>(
    graphql`
      query hazardDetailsQuery(
        $ids: [String!]!
        $campaignId: ID
        $includeOwnBooks: Boolean!
        $onlyAssigned: Boolean!
        $locale: String!
      ) {
        compendiumEntriesByIds(
          ids: $ids
          campaignId: $campaignId
          includeOwnBooks: $includeOwnBooks
          onlyAssigned: $onlyAssigned
          locale: $locale
        ) {
          name
          type
          typeDefinition
          description
          data
          rolls
          restricted
          ...compendiumEntryView_entry
        }
      }
    `,
    { ids: [entryId], campaignId, ...books, locale },
    { fetchPolicy: 'store-or-network' },
  );

  return data.compendiumEntriesByIds[0];
}

type EntryProps = { entryId: string; campaignId: string };

function Kind({ entryId, campaignId }: EntryProps) {
  const { typeLabel } = useEntryTypeLabels();
  const entry = useHazardEntry(entryId, campaignId);

  return entry && !entry.restricted ? typeLabel(entry.type, parseEntryTypeDefinition(entry.typeDefinition)) : null;
}

export function HazardKind(props: EntryProps) {
  return (
    <QueryBoundary fallback={null} errorFallback={null}>
      <Kind {...props} />
    </QueryBoundary>
  );
}

const follows = 'party';

type LevelChoiceProps = {
  name: string;
  level: number | null;
  answer: HazardAnswer;
  onChange?: (level: number | null) => void;
};

function LevelChoice({ name, level, answer: { level: counted, levels }, onChange }: LevelChoiceProps) {
  const { t } = useLingui();

  if (!levels?.length) {
    return null;
  }

  const rangeAt = (value: number | null | undefined) =>
    levels.find(({ min, max }) => value !== null && value !== undefined && value >= min && value <= max);
  const labelOf = ({ min, max }: { min: number; max: number }) =>
    min === max ? t`Level ${min}` : t`Levels ${min} to ${max}`;
  const current = rangeAt(counted);
  const currentLabel = current && labelOf(current);
  const status = currentLabel && t`Counts now: ${currentLabel}`;

  if (!onChange) {
    return status ? (
      <Text size={TextSize.Small} color={TextColor.Secondary}>
        {status}
      </Text>
    ) : null;
  }

  const chosen = rangeAt(level);

  return (
    <HazardLevel>
      <Field label={t({ message: `Level`, context: `level of a hazard` })} description={status}>
        <Select
          aria-label={t`Level of ${name}`}
          value={level === null ? follows : String(chosen?.min ?? level)}
          options={[
            { value: follows, label: t`Follows the party` },
            ...levels.map((range) => ({ value: String(range.min), label: labelOf(range) })),
          ]}
          onValueChange={(next) => onChange(next === follows ? null : Number(next))}
        />
      </Field>
    </HazardLevel>
  );
}

export type HazardDetailsProps = EntryProps & {
  name: string;
  rules: LoadedHazardRules | null;
  party: readonly PartyMember[];
  level: number | null;
  onLevelChange?: (level: number | null) => void;
  defaultOpen?: boolean;
};

type LoadedDetailsProps = Omit<HazardDetailsProps, 'defaultOpen'> & { isOpen: boolean; onToggle: () => void };

function LoadedDetails({
  name,
  entryId,
  campaignId,
  rules,
  party,
  level,
  onLevelChange,
  isOpen,
  onToggle,
}: LoadedDetailsProps) {
  const { t } = useLingui();
  const panelId = useId();
  const entry = useHazardEntry(entryId, campaignId);
  const pluginId =
    entry && !entry.restricted && rules?.entryTypes.includes(entry.type) ? (rules.pluginId ?? null) : null;
  const request: HazardRequest | null =
    entry && pluginId
      ? {
          entry: entryId,
          name: entry.name,
          type: entry.type,
          description: entry.description ?? undefined,
          data: (parseJson(entry.data) ?? undefined) as HazardRequest['data'],
          rolls: entry.rolls ? parseRolls(entry.rolls) : undefined,
          party: [...party],
          level: level ?? undefined,
        }
      : null;
  const { answer, hasFailed } = useHazardView(pluginId, request);

  if (!entry) {
    return <Text color={TextColor.Muted}>{t`The compendium has no such entry.`}</Text>;
  }

  return (
    <HazardBody>
      {answer && <LevelChoice name={name} level={level} answer={answer} onChange={onLevelChange} />}
      {hasFailed && (
        <Text role="status" size={TextSize.Small} color={TextColor.Danger}>
          {t`The rule system could not fit this to the party. It is shown as the compendium has it.`}
        </Text>
      )}
      <HazardToggle
        type="button"
        aria-label={t`Text, values and rolls: ${name}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <ChevronRight aria-hidden />
        {t`Text, values and rolls`}
      </HazardToggle>
      {/* Hidden instead of removed, so that a rolled result stays. */}
      <div id={panelId} hidden={!isOpen}>
        {answer ? (
          <LinkScope scope={LinkScopeKind.None}>
            <EdgeToEdgeDisplayContext value={true}>
              <CompendiumEntryView
                entry={entry}
                campaignId={campaignId}
                settled={pluginId ? { ...answer, pluginId } : undefined}
                isShort
              />
            </EdgeToEdgeDisplayContext>
          </LinkScope>
        ) : (
          <Spinner label={t`Loading`} />
        )}
      </div>
    </HazardBody>
  );
}

// The same while preparing and while running: level ranges, text, values and rolls for the party.
export function HazardDetails({ defaultOpen = false, ...props }: HazardDetailsProps) {
  const { t } = useLingui();
  // Held here, the details are mounted again when the rules arrive
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const hasEntries = useRuleEntries() !== null;
  const { rules, campaignId } = props;
  const details = <LoadedDetails {...props} isOpen={isOpen} onToggle={() => setIsOpen((current) => !current)} />;

  return (
    <QueryBoundary
      fallback={<Spinner label={t`Loading`} />}
      errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
    >
      {rules && !hasEntries ? (
        <RuleEntriesProvider
          systemId={rules.systemId}
          campaignId={campaignId}
          onlyUnlocked
          pack={rules.pack}
          replacedEntries={rules.replacedEntries}
        >
          {details}
        </RuleEntriesProvider>
      ) : (
        details
      )}
    </QueryBoundary>
  );
}
