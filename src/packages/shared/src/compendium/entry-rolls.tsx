import { useLingui } from '@lingui/react/macro';
import { useEffect, useMemo, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { HeadingSize, Text, TextColor, TextElement } from '@lorewyrm/design-system';
import type { RollDescription, RollResult } from '@lorewyrm/plugin-api';

import { isImpossible } from '../character-sheet/roll-circumstance';
import { RollMark } from '../character-sheet/roll-mark';
import { missingValue } from '../character-sheet/widgets/widget-props';
import { useLocale } from '../i18n/locale-provider';
import { HeaderLineHeading } from '../plugin-display/header-line.styled';
import { QueryBoundary } from '../relay/query-boundary';
import { RollButton } from '../rolls/roll-button';
import { RollOutcomeText } from '../rolls/roll-outcome-text';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import { RulePluginStatus } from '../rule-engine/use-rule-plugin-bundle';
import { useRules } from '../rule-engine/use-rules';
import type { entryRollsPluginQuery } from './__generated__/entryRollsPluginQuery.graphql';
import type { entryRollsQuery } from './__generated__/entryRollsQuery.graphql';
import { BookScope, useBookArguments, useBookScope } from './book-scope';
import { RollExpressions, RollLabel, RollList, RollRow, RollSection } from './entry-rolls.styled';
import { type EntryRoll, parseRolls, rawEntryRolls, resolvedEntryRolls } from './entry-rolls-data';
import { randomSeed } from './random-seed';
import { useRollLabels } from './use-roll-labels';

type RollHandler = (roll: EntryRoll, label: string) => void;

function RollExpression({ roll, label, onRoll }: { roll: EntryRoll; label: string; onRoll?: RollHandler }) {
  const text = roll.text;

  if (isImpossible(roll.circumstance)) {
    return (
      <Text as={TextElement.Span} color={TextColor.Secondary}>
        {missingValue}
      </Text>
    );
  }

  if (!onRoll || !roll.dice || !roll.request) {
    return (
      <Text as={TextElement.Span} color={TextColor.Secondary}>
        {text}
      </Text>
    );
  }

  return <RollButton label={label} text={text} onRoll={() => onRoll(roll, label)} />;
}

function RollRows({ rolls, onRoll }: { rolls: readonly EntryRoll[]; onRoll?: RollHandler }) {
  const { t } = useLingui();
  const { rollTypeLabel } = useRollLabels();

  return (
    <RollList>
      {rolls.map((roll) => {
        const label = roll.label ?? rollTypeLabel(roll.type);

        return (
          <RollRow key={roll.key}>
            <RollLabel>{label}</RollLabel>
            <RollExpressions>
              <RollExpression roll={roll} label={label} onRoll={onRoll} />
              <RollMark circumstance={roll.circumstance} />
              {(isImpossible(roll.circumstance) ? [] : roll.damage).map((damage) => (
                <RollExpression
                  key={damage.key}
                  roll={damage}
                  label={damage.label ?? t`${label} damage`}
                  onRoll={onRoll}
                />
              ))}
            </RollExpressions>
          </RollRow>
        );
      })}
    </RollList>
  );
}

type RollState =
  { status: 'result'; label: string; text: string; result: RollResult } | { status: 'failed'; label: string };

function RollResultText({ state }: { state: RollState }) {
  const { t } = useLingui();
  const label = state.label;

  if (state.status === 'failed') {
    return <Text color={TextColor.Danger}>{t`${label} could not be rolled. Try again.`}</Text>;
  }

  return <RollOutcomeText label={label} text={state.text} result={state.result} />;
}

function PluginRolls({ pluginId, rolls }: { pluginId: string; rolls: readonly EntryRoll[] }) {
  const { locale } = useLocale();
  const host = usePluginHost();
  const entries = useRuleEntries() ?? undefined;
  const [state, setState] = useState<RollState | null>(null);

  const roll: RollHandler = ({ request, text }, label) => {
    if (!request) {
      return;
    }

    host.resolveRoll(pluginId, { roll: request }, randomSeed(), { locale, entries }).then(
      (result) => setState({ status: 'result', label, text, result }),
      () => setState({ status: 'failed', label }),
    );
  };

  return (
    <>
      <RollRows rolls={rolls} onRoll={roll} />
      <div role="status">{state && <RollResultText state={state} />}</div>
    </>
  );
}

function CampaignRolls({ rolls, campaignId }: { rolls: readonly EntryRoll[]; campaignId: string }) {
  const { campaign } = useLazyLoadQuery<entryRollsPluginQuery>(
    graphql`
      query entryRollsPluginQuery($id: ID!) {
        campaign(id: $id) {
          id
          rulePlugin {
            systemId
            ...useRules_plugin
          }
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );
  const plugin = campaign?.rulePlugin;
  const { status, pluginId, pack, replacedEntries } = useRules(plugin);
  const hasEntries = useRuleEntries() !== null;
  const books = useBookScope();

  if (!plugin || status !== RulePluginStatus.Ready || !pluginId || !pack) {
    return <RollRows rolls={rolls} />;
  }

  const pluginRolls = <PluginRolls pluginId={pluginId} rolls={rolls} />;

  return hasEntries ? (
    pluginRolls
  ) : (
    <RuleEntriesProvider
      systemId={plugin.systemId}
      campaignId={campaignId}
      onlyUnlocked={books !== BookScope.OwnCharacter}
      pack={pack}
      replacedEntries={replacedEntries}
    >
      {pluginRolls}
    </RuleEntriesProvider>
  );
}

function RollsWithHost({ rolls, campaignId }: { rolls: readonly EntryRoll[]; campaignId: string | null }) {
  const plain = <RollRows rolls={rolls} />;

  return campaignId ? (
    <QueryBoundary fallback={plain} errorFallback={plain}>
      <CampaignRolls rolls={rolls} campaignId={campaignId} />
    </QueryBoundary>
  ) : (
    plain
  );
}

type EntryRollsProps = {
  entryId: string;
  rolls: string | null | undefined;
  campaignId: string | null;
  preferredSource?: string | null;
};

function ResolvedRolls({ entryId, rolls, campaignId, preferredSource = null }: EntryRollsProps) {
  const { locale } = useLocale();
  const books = useBookArguments();
  const data = useLazyLoadQuery<entryRollsQuery>(
    graphql`
      query entryRollsQuery(
        $ids: [String!]!
        $campaignId: ID
        $includeOwnBooks: Boolean!
        $onlyAssigned: Boolean!
        $preferredSource: String
        $locale: String!
      ) {
        compendiumEntriesByIds(
          ids: $ids
          campaignId: $campaignId
          includeOwnBooks: $includeOwnBooks
          onlyAssigned: $onlyAssigned
          preferredSource: $preferredSource
          locale: $locale
        ) {
          resolvedRolls(locale: $locale) {
            type
            label
            dice
            text
            circumstance {
              tone
              label
              short
              reason
            }
            damage {
              type
              label
              dice
              text
            }
          }
        }
      }
    `,
    { ids: [entryId], campaignId, ...books, preferredSource, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const resolved = data.compendiumEntriesByIds[0]?.resolvedRolls;
  const entryRolls = useMemo(() => resolvedEntryRolls(resolved ?? [], parseRolls(rolls)), [resolved, rolls]);

  return <RollsWithHost rolls={entryRolls} campaignId={campaignId} />;
}

type SettledRollsProps = { pluginId: string; rolls: string | null | undefined; campaignId: string | null };

// Rolls that are not those of the stored entry, so the server cannot describe them.
export function SettledRolls({ pluginId, rolls, campaignId }: SettledRollsProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const host = usePluginHost();
  const entries = useRuleEntries() ?? undefined;
  const parsed = useMemo(() => parseRolls(rolls), [rolls]);
  const [described, setDescribed] = useState<{ of: typeof parsed; texts: RollDescription[] } | null>(null);

  useEffect(() => {
    let active = true;
    host.describeRolls(pluginId, { rolls: parsed }, { locale, entries }).then(
      (texts) => active && setDescribed({ of: parsed, texts }),
      // A plugin without the hook shows them as they are written
      () => active && setDescribed(null),
    );
    return () => {
      active = false;
    };
  }, [entries, host, locale, parsed, pluginId]);

  const shown = described?.of === parsed ? resolvedEntryRolls(described.texts, parsed) : rawEntryRolls(parsed, locale);

  return (
    <RollSection>
      <HeaderLineHeading level={3} size={HeadingSize.Small}>
        {t`Rolls`}
      </HeaderLineHeading>
      <RollsWithHost rolls={shown} campaignId={campaignId} />
    </RollSection>
  );
}

export function EntryRolls(props: EntryRollsProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const raw = useMemo(() => rawEntryRolls(parseRolls(props.rolls), locale), [props.rolls, locale]);

  if (raw.length === 0) {
    return null;
  }

  return (
    <RollSection>
      <HeaderLineHeading level={3} size={HeadingSize.Small}>
        {t`Rolls`}
      </HeaderLineHeading>
      <QueryBoundary
        fallback={<RollRows rolls={raw} />}
        errorFallback={<RollsWithHost rolls={raw} campaignId={props.campaignId} />}
      >
        <ResolvedRolls {...props} />
      </QueryBoundary>
    </RollSection>
  );
}
