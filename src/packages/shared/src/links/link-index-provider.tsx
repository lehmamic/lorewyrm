import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment, useSubscribeToInvalidationState } from 'react-relay';
import { useLocation } from 'react-router';
import type { GraphQLTaggedNode, OperationType } from 'relay-runtime';

import { useLocale } from '../i18n/locale-provider';
import { packOf } from '../rule-engine/parse-pack';
import { useQuietPluginSource } from '../rule-engine/use-plugin-source';
import type { linkIndexProviderCampaignQuery } from './__generated__/linkIndexProviderCampaignQuery.graphql';
import type { linkIndexProviderCompendiumQuery } from './__generated__/linkIndexProviderCompendiumQuery.graphql';
import type { linkIndexProviderWorldQuery } from './__generated__/linkIndexProviderWorldQuery.graphql';
import { LinkScopeKind } from './can-link';
import { createLinkIndex } from './link-index';
import { LinkIndexContext, RefreshLinksContext } from './link-index-context';
import { LinkKind } from './link-kind';
import { LinkScope } from './link-scope';
import type { LinkTarget } from './link-target';

const campaignQuery = graphql`
  query linkIndexProviderCampaignQuery($id: ID!) {
    campaign(id: $id) {
      id
      world {
        worldId
      }
      ruleSystem {
        id
      }
      linkTargets {
        kind
        targetId
        name
        aliases
        category
        isCampaignArticle
      }
    }
  }
`;

const worldQuery = graphql`
  query linkIndexProviderWorldQuery($id: ID!) {
    world(id: $id) {
      id
      linkTargets {
        kind
        targetId
        name
        aliases
        category
        isCampaignArticle
      }
    }
  }
`;

const compendiumQuery = graphql`
  query linkIndexProviderCompendiumQuery($id: ID!, $locale: String!) {
    campaign(id: $id) {
      id
      ruleSystem {
        id
      }
      rulePlugin {
        systemId
        version
      }
      compendiumLinkTargets(locale: $locale) {
        entryId
        replacedIds
        type
        name
      }
    }
  }
`;

type Snapshot<T> = { key: string; data: T; text: string };

function useQuietQuery<TQuery extends OperationType>(
  query: GraphQLTaggedNode,
  variables: TQuery['variables'] | null,
  trigger: string,
  retryTrigger = trigger,
): TQuery['response'] | null {
  const environment = useRelayEnvironment();
  const key = variables && JSON.stringify(variables);
  const [snapshot, setSnapshot] = useState<Snapshot<TQuery['response']> | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState({ retryTrigger, count: 0 });

  if (attempt.retryTrigger !== retryTrigger) {
    setAttempt({ retryTrigger, count: hasFailed ? attempt.count + 1 : attempt.count });
    setHasFailed(false);
  }

  useEffect(() => {
    if (key === null) {
      return;
    }

    const subscription = fetchQuery<TQuery>(environment, query, JSON.parse(key) as TQuery['variables']).subscribe({
      next: (data) => {
        const text = JSON.stringify(data);
        setHasFailed(false);
        setSnapshot((current) => (current?.key === key && current.text === text ? current : { key, data, text }));
      },
      error: () => setHasFailed(true),
    });
    return () => subscription.unsubscribe();
  }, [environment, key, query, trigger, attempt.count]);

  return snapshot?.key === key ? snapshot.data : null;
}

const kindOf: Record<string, LinkKind | undefined> = {
  ARTICLE: LinkKind.Article,
  CHARACTER: LinkKind.Character,
  STATBLOCK: LinkKind.Statblock,
};

type LoadedTarget = NonNullable<linkIndexProviderWorldQuery['response']['world']>['linkTargets'][number];

function toTarget({ kind, targetId, name, aliases, category, isCampaignArticle }: LoadedTarget): LinkTarget[] {
  const known = kindOf[kind];

  return known ? [{ kind: known, id: targetId, name, aliases, category: category ?? null, isCampaignArticle }] : [];
}

export type LinkIndexProviderProps = {
  campaignId: string | null;
  worldId: string | null;
  children: ReactNode;
};

export function LinkIndexProvider({ campaignId, worldId, children }: LinkIndexProviderProps) {
  const { pathname } = useLocation();
  const { locale } = useLocale();
  const [refreshCount, setRefreshCount] = useState(0);
  const [invalidationCount, setInvalidationCount] = useState(0);
  const refresh = useCallback(() => setRefreshCount((count) => count + 1), []);
  const trigger = `${pathname}#${refreshCount}#${invalidationCount}`;
  const routeWorldId = campaignId ? null : worldId;

  useSubscribeToInvalidationState([], () => setInvalidationCount((count) => count + 1));

  const campaign = useQuietQuery<linkIndexProviderCampaignQuery>(
    campaignQuery,
    campaignId ? { id: campaignId } : null,
    trigger,
  )?.campaign;
  const world = useQuietQuery<linkIndexProviderWorldQuery>(
    worldQuery,
    routeWorldId ? { id: routeWorldId } : null,
    trigger,
  )?.world;
  const ruleSystemId = campaign?.ruleSystem.id;
  const loadedCompendium = useQuietQuery<linkIndexProviderCompendiumQuery>(
    compendiumQuery,
    campaignId && ruleSystemId ? { id: campaignId, locale } : null,
    `${ruleSystemId}#${invalidationCount}`,
    pathname,
  )?.campaign;
  const compendium = loadedCompendium?.ruleSystem.id === ruleSystemId ? loadedCompendium : null;

  const pluginSource = useQuietPluginSource(compendium?.rulePlugin);
  const pack = pluginSource ? packOf(pluginSource) : null;

  const index = useMemo(() => {
    const loaded = campaign ?? world;

    if (!loaded) {
      return null;
    }

    return createLinkIndex({
      campaignId,
      worldId: campaign?.world.worldId ?? routeWorldId,
      targets: [
        ...loaded.linkTargets.flatMap(toTarget),
        ...(compendium?.compendiumLinkTargets ?? []).map(({ entryId, replacedIds, type, name }) => ({
          kind: LinkKind.Compendium,
          id: entryId,
          replacedIds,
          name,
          aliases: [],
          category: type,
          isCampaignArticle: false,
        })),
      ],
      types: { loot: pack?.loot?.entryTypes ?? [], statblock: pack?.statblock?.entryTypes ?? [] },
    });
  }, [campaign, campaignId, compendium, pack, routeWorldId, world]);

  const scope = campaignId ? LinkScopeKind.Campaign : worldId ? LinkScopeKind.World : LinkScopeKind.None;

  return (
    <RefreshLinksContext value={refresh}>
      <LinkIndexContext value={index}>
        <LinkScope scope={scope}>{children}</LinkScope>
      </LinkIndexContext>
    </RefreshLinksContext>
  );
}
