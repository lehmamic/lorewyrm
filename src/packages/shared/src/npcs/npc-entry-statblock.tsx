import { useLingui } from '@lingui/react/macro';
import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';

import { Spinner, Text } from '@lorewyrm/design-system';
import type { PluginPack, StatblockData, StatblockPicks } from '@lorewyrm/plugin-api';

import { CompendiumEntryLink } from '../compendium/compendium-entry-link';
import { CompendiumEntryView } from '../compendium/compendium-entry-view';
import { useLocale } from '../i18n/locale-provider';
import { useQueuedValue } from '../relay/use-queued-value';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { RulesLoadError } from '../rule-engine/rules-load-error';
import { CampaignRules } from '../session-run/campaign-rules';
import { StatblockBody } from '../statblocks/statblock-body';
import { useStatblockView } from '../statblocks/use-statblock-view';
import type { npcEntryStatblockPicksQuery } from './__generated__/npcEntryStatblockPicksQuery.graphql';
import type { npcEntryStatblockQuery } from './__generated__/npcEntryStatblockQuery.graphql';
import { MissingStatblock } from './npc-missing-statblock';
import { NpcStatblockChoices, OpenChoicesBadge } from './npc-statblock-choices';
import { allOpenPicks, picksOf, type SavedPick, savedPicksOf } from './statblock-picks';
import { settledPicks, type StatblockEntryTexts, useEntryRequest, useEntryStatblock } from './use-entry-statblock';
import { useSetNpcStatblockMutation } from './use-set-npc-statblock-mutation';

const picksQuery = graphql`
  query npcEntryStatblockPicksQuery($id: ID!) {
    node(id: $id) {
      ... on Article {
        npc {
          statblock {
            entryId
            choices {
              choice
              options
            }
          }
        }
      }
    }
  }
`;

type ChoosableProps = {
  articleId: string;
  entryId: string;
  saved: readonly SavedPick[];
  entry: StatblockEntryTexts;
  pack: PluginPack;
  pluginId: string;
  plain: React.ReactNode;
};

function ReadStatblock({ pluginId, data }: { pluginId: string; data: StatblockData }) {
  return <StatblockBody {...useStatblockView(pluginId, data)} />;
}

function ChoosableStatblock({ articleId, entryId, saved, entry, pack, pluginId, plain }: ChoosableProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const host = usePluginHost();
  const entries = useRuleEntries() ?? undefined;
  const environment = useRelayEnvironment();
  const request = useEntryRequest(entry);
  const { execute } = useSetNpcStatblockMutation();
  const savedPicks = useMemo(() => picksOf(saved), [saved]);

  const save = useCallback(
    async (next: StatblockPicks) => {
      const { choices } = await settledPicks(host, pluginId, request, next, { locale, entries });
      await execute({
        id: articleId,
        statblock: { entryId, statblockId: null, characterId: null, choices: savedPicksOf(choices) },
      });
    },
    [articleId, entries, entryId, execute, host, locale, pluginId, request],
  );
  const load = useCallback(async () => {
    const data = await fetchQuery<npcEntryStatblockPicksQuery>(environment, picksQuery, { id: articleId }).toPromise();
    return picksOf(data?.node?.npc?.statblock?.choices);
  }, [articleId, environment]);
  const { value: picks, change } = useQueuedValue(savedPicks, save, load);
  const { reading, hasFailed, retry } = useEntryStatblock(pluginId, request, picks);

  if (hasFailed) {
    return (
      <>
        <RulesLoadError onRetry={retry} />
        {plain}
      </>
    );
  }
  if (!reading) {
    return <Spinner label={t`Loading the stat block`} />;
  }
  if (reading.offered.length === 0 || !reading.data) {
    return plain;
  }

  return (
    <>
      <div>
        <OpenChoicesBadge count={allOpenPicks(reading.offered, picks)} />
      </div>
      <NpcStatblockChoices
        pack={pack}
        offered={reading.offered}
        picks={picks}
        onPick={(choiceId, options) => change((current) => ({ ...current, [choiceId]: { options } }))}
      />
      <ReadStatblock pluginId={pluginId} data={reading.data} />
    </>
  );
}

type NpcEntryStatblockProps = {
  campaignId: string;
  articleId: string;
  entryId: string;
  picks: readonly SavedPick[];
};

export function NpcEntryStatblock({ campaignId, articleId, entryId, picks }: NpcEntryStatblockProps) {
  const { locale } = useLocale();
  const { compendiumEntriesByIds, campaign } = useLazyLoadQuery<npcEntryStatblockQuery>(
    graphql`
      query npcEntryStatblockQuery($ids: [String!]!, $campaignId: ID!, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          name
          description
          data
          restricted
          ...compendiumEntryView_entry
        }
        campaign(id: $campaignId) {
          ...campaignRules_campaign
        }
      }
    `,
    { ids: [entryId], campaignId, locale },
    { fetchPolicy: 'store-and-network' },
  );
  const entry = compendiumEntriesByIds[0];

  if (!entry) {
    return <MissingStatblock />;
  }

  const plain = <CompendiumEntryView entry={entry} campaignId={campaignId} />;

  return (
    <>
      <Text>
        <CompendiumEntryLink entryId={entryId}>{entry.name}</CompendiumEntryLink>
      </Text>
      {entry.restricted || !campaign ? (
        plain
      ) : (
        <CampaignRules campaign={campaign} placeholder={plain}>
          {(rules) =>
            rules?.pack.statblock && rules.pluginId ? (
              <ChoosableStatblock
                articleId={articleId}
                entryId={entryId}
                saved={picks}
                entry={entry}
                pack={rules.pack}
                pluginId={rules.pluginId}
                plain={plain}
              />
            ) : (
              plain
            )
          }
        </CampaignRules>
      )}
    </>
  );
}
