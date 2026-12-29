import { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { ArrowRightLeft, CalendarDays, FileText, Globe, ScrollText, Skull, Swords, UserRound } from 'lucide-react';
import { useMemo } from 'react';
import { useRelayEnvironment } from 'react-relay';
import { useMatch, useNavigate } from 'react-router';

import { Cover, CoverSize } from '@lorewyrm/design-system';

import { toCoverColor } from '../../appearance/appearance-color';
import { ArticleCategoryIcon } from '../../articles/article-category-icon';
import { useArticleLabels } from '../../articles/use-article-labels';
import { useCampaignLabels } from '../../campaigns/use-campaign-labels';
import { useCharacterLabels } from '../../characters/use-character-labels';
import { useDateFormat } from '../../i18n/format-date';
import { useEntryPeek } from '../../links/entry-peek-context';
import type { EntryRef } from '../../links/entry-ref';
import { useLinkIndex } from '../../links/link-index-context';
import { LinkKind } from '../../links/link-kind';
import { parseLocalDateTime } from '../../relay/scalars';
import {
  campaignArticlePath,
  campaignEncountersPath,
  campaignPath,
  campaignSessionsPath,
  campaignStatblocksPath,
  characterPath,
  sessionRunPattern,
  worldPath,
  worldWikiPath,
} from '../../routing/app-path';
import { useActiveContext } from '../../routing/use-active-context';
import { groupSessions } from '../../sessions/group-sessions';
import { useSessionLabels } from '../../sessions/use-session-labels';
import {
  type AppCommand,
  AppCommandEffect,
  AppCommandGroup,
  type AppCommandHit,
  AppCommandOrigin,
  type AppCommandParameters,
  AppCommandSearchKind,
  AppCommandSection,
} from '../app-command';
import { type CommandContent, type CommandContentArticle, loadCommandContent } from './load-command-content';

function idParameters(titles: Record<string, string>): AppCommandParameters {
  return {
    type: 'object',
    properties: Object.fromEntries(
      Object.entries(titles).map(([name, title]) => [name, { type: 'string', title, minLength: 1 }]),
    ),
    required: Object.keys(titles),
  };
}

export function useContentCommands(): AppCommand[] {
  const { t } = useLingui();
  const navigate = useNavigate();
  const environment = useRelayEnvironment();
  const { campaignId: activeCampaignId } = useActiveContext();
  const { categoryLabel } = useArticleLabels();
  const { roleLabel } = useCampaignLabels();
  const { characterName } = useCharacterLabels();
  const { statusLabel } = useSessionLabels();
  const { formatDateTime } = useDateFormat();
  const isRunningSession = useMatch(sessionRunPattern) !== null;
  const peek = useEntryPeek();
  const linkIndex = useLinkIndex();

  return useMemo(() => {
    const open = (reference: EntryRef, isInScope: boolean, path: string, origin: AppCommandOrigin) =>
      isRunningSession && isInScope && peek
        ? peek.open(reference, { keepsFocus: origin === AppCommandOrigin.Agent })
        : navigate(path);
    const listOf = (group: AppCommandGroup, hitsOf: (content: CommandContent) => AppCommandHit[]) => ({
      kind: AppCommandSearchKind.List,
      group,
      load: async () => hitsOf(await loadCommandContent(environment)),
    });
    const articleHit = (
      article: CommandContentArticle,
      owner: { name: string; parameters: Record<string, string> },
    ): AppCommandHit => ({
      key: article.articleId,
      title: article.name,
      keywords: article.searchTexts,
      description: `${categoryLabel(article.category)} · ${owner.name}`,
      icon: <ArticleCategoryIcon category={article.category} />,
      parameters: { ...owner.parameters, articleId: article.articleId },
    });

    const sessionHits = ({ sessions }: CommandContent): AppCommandHit[] => {
      const { upcoming, past } = groupSessions(sessions, LocalDateTime.now());

      return [...upcoming, ...past].map(({ id, title, status, date, campaign }) => ({
        key: id,
        title,
        description: [statusLabel(status), date ? formatDateTime(parseLocalDateTime(date)) : null, campaign.name]
          .filter(Boolean)
          .join(' · '),
        icon: <CalendarDays aria-hidden />,
        parameters: { campaignId: campaign.campaignId, sessionId: id },
      }));
    };

    return [
      {
        id: 'session.open',
        title: t`Open session`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <CalendarDays aria-hidden />,
        parameters: idParameters({ campaignId: t`Campaign`, sessionId: t`Session` }),
        isAvailable: true,
        run: ({ campaignId, sessionId }) => navigate(campaignSessionsPath(campaignId, sessionId)),
        search: {
          ...listOf(AppCommandGroup.Sessions, sessionHits),
          next: async () => {
            const content = await loadCommandContent(environment);
            const { upcoming } = groupSessions(content.sessions, LocalDateTime.now());
            const next = upcoming.find(({ date }) => date);

            return sessionHits(content).find(({ key }) => key === next?.id) ?? null;
          },
        },
      },
      {
        id: 'campaign.switch',
        title: t`Switch campaign`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <ArrowRightLeft aria-hidden />,
        parameters: idParameters({ campaignId: t`Campaign` }),
        isAvailable: true,
        run: ({ campaignId }) => navigate(campaignPath(campaignId)),
        search: listOf(AppCommandGroup.Campaigns, ({ campaigns }) =>
          campaigns.map((campaign) => ({
            key: campaign.id,
            title: campaign.name,
            description: [
              campaign.world.name,
              roleLabel(campaign.viewerRole),
              campaign.id === activeCampaignId ? t`Active` : null,
            ]
              .filter(Boolean)
              .join(' · '),
            icon: <Cover color={toCoverColor(campaign.appearance.color)} size={CoverSize.Dot} />,
            parameters: { campaignId: campaign.id },
          })),
        ),
      },
      {
        id: 'world.open',
        title: t`Open world`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <Globe aria-hidden />,
        parameters: idParameters({ worldId: t`World` }),
        isAvailable: true,
        run: ({ worldId }) => navigate(worldPath(worldId)),
        search: listOf(AppCommandGroup.World, ({ worlds }) =>
          worlds.map((world) => ({
            key: world.id,
            title: world.name,
            description: t`World`,
            icon: <Cover color={toCoverColor(world.appearance.color)} size={CoverSize.Dot} />,
            parameters: { worldId: world.id },
          })),
        ),
      },
      {
        id: 'worldArticle.open',
        title: t`Open world article`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <FileText aria-hidden />,
        parameters: idParameters({ worldId: t`World`, articleId: t`Article` }),
        isAvailable: true,
        run: ({ worldId, articleId }, origin) =>
          open(
            { kind: LinkKind.Article, id: articleId },
            worldId === linkIndex?.worldId,
            worldWikiPath(worldId, articleId),
            origin,
          ),
        search: listOf(AppCommandGroup.World, ({ worlds }) =>
          worlds.flatMap((world) =>
            world.articles.map((article) =>
              articleHit(article, { name: world.name, parameters: { worldId: world.id } }),
            ),
          ),
        ),
      },
      {
        id: 'campaignArticle.open',
        title: t`Open campaign article`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <ScrollText aria-hidden />,
        parameters: idParameters({ campaignId: t`Campaign`, articleId: t`Article` }),
        isAvailable: true,
        run: ({ campaignId, articleId }, origin) => {
          const reference = { kind: LinkKind.Article, id: articleId };
          const category = linkIndex?.find(reference)?.category ?? null;
          return open(
            reference,
            campaignId === activeCampaignId,
            campaignArticlePath(campaignId, { id: articleId, category }),
            origin,
          );
        },
        search: listOf(AppCommandGroup.CampaignContent, ({ campaigns }) =>
          campaigns.flatMap((campaign) =>
            campaign.articles.map((article) =>
              articleHit(article, { name: campaign.name, parameters: { campaignId: campaign.id } }),
            ),
          ),
        ),
      },
      {
        id: 'statblock.open',
        title: t`Open stat block`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <Skull aria-hidden />,
        parameters: idParameters({ campaignId: t`Campaign`, statblockId: t`Stat block` }),
        isAvailable: true,
        run: ({ campaignId, statblockId }, origin) =>
          open(
            { kind: LinkKind.Statblock, id: statblockId },
            campaignId === activeCampaignId,
            campaignStatblocksPath(campaignId, statblockId),
            origin,
          ),
        search: listOf(AppCommandGroup.CampaignContent, ({ campaigns }) =>
          campaigns.flatMap((campaign) =>
            campaign.statblocks.map((statblock) => ({
              key: statblock.id,
              title: statblock.name,
              description: `${t`Stat block`} · ${campaign.name}`,
              icon: <Skull aria-hidden />,
              parameters: { campaignId: campaign.id, statblockId: statblock.id },
            })),
          ),
        ),
      },
      {
        id: 'encounter.open',
        title: t`Open encounter`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <Swords aria-hidden />,
        parameters: idParameters({ campaignId: t`Campaign`, encounterId: t`Encounter` }),
        isAvailable: true,
        run: ({ campaignId, encounterId }) => navigate(campaignEncountersPath(campaignId, encounterId)),
        search: listOf(AppCommandGroup.CampaignContent, ({ campaigns }) =>
          campaigns.flatMap((campaign) =>
            campaign.encounters.map((encounter) => ({
              key: encounter.id,
              title: encounter.title,
              description: `${t`Encounter`} · ${campaign.name}`,
              icon: <Swords aria-hidden />,
              parameters: { campaignId: campaign.id, encounterId: encounter.id },
            })),
          ),
        ),
      },
      {
        id: 'character.open',
        title: t`Open character`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <UserRound aria-hidden />,
        parameters: idParameters({ characterId: t`Character` }),
        isAvailable: true,
        run: ({ characterId }, origin) => {
          const reference = { kind: LinkKind.Character, id: characterId };
          return open(reference, Boolean(linkIndex?.find(reference)), characterPath(null, characterId), origin);
        },
        search: listOf(AppCommandGroup.Characters, ({ characters }) =>
          characters.map((character) => ({
            key: character.id,
            title: characterName(character.name),
            description: [character.ruleSystem.name, character.currentCampaign?.name].filter(Boolean).join(' · '),
            icon: <UserRound aria-hidden />,
            parameters: { characterId: character.id },
          })),
        ),
      },
    ];
  }, [
    activeCampaignId,
    categoryLabel,
    characterName,
    environment,
    formatDateTime,
    isRunningSession,
    linkIndex,
    navigate,
    peek,
    roleLabel,
    statusLabel,
    t,
  ]);
}
