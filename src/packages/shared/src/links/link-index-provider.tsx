import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { graphql, useSubscribeToInvalidationState } from 'react-relay';
import { useLocation } from 'react-router';

import { useLocale } from '../i18n/locale-provider';
import { useQuietQuery } from '../relay/use-quiet-query';
import { packOf } from '../rule-engine/parse-pack';
import { useQuietPluginSource } from '../rule-engine/use-plugin-source';
import type { linkIndexProviderCampaignQuery } from './__generated__/linkIndexProviderCampaignQuery.graphql';
import type { linkIndexProviderCompendiumQuery } from './__generated__/linkIndexProviderCompendiumQuery.graphql';
import type { linkIndexProviderWorldQuery } from './__generated__/linkIndexProviderWorldQuery.graphql';
import { LinkScopeKind } from './can-link';
import { compendiumTargetsOf } from './compendium-targets';
import { createLinkIndex } from './link-index';
import { LinkIndexContext, RefreshLinksContext } from './link-index-context';
import { LinkKind } from './link-kind';
import { LinkScope } from './link-scope';
import type { LinkTarget } from './link-target';

const campaignQuery = graphql`
  query linkIndexProviderCampaignQuery($id: ID!, $asPlayers: Boolean!) {
    campaign(id: $id) {
      id
      world {
        worldId
      }
      ruleSystem {
        id
      }
      linkTargets(asPlayers: $asPlayers) {
        kind
        targetId
        name
        aliases
        texts {
          language
          name
          aliases
        }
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
        texts {
          language
          name
          aliases
        }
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
        texts {
          language
          name
          wordForms
          listForms
        }
      }
    }
  }
`;

const kindOf: Record<string, LinkKind | undefined> = {
  ARTICLE: LinkKind.Article,
  CHARACTER: LinkKind.Character,
  STATBLOCK: LinkKind.Statblock,
};

type LoadedTarget = NonNullable<linkIndexProviderWorldQuery['response']['world']>['linkTargets'][number];

function toTarget({ kind, targetId, category, ...target }: LoadedTarget): LinkTarget[] {
  const known = kindOf[kind];

  return known ? [{ ...target, kind: known, id: targetId, category: category ?? null }] : [];
}

export type LinkIndexProviderProps = {
  campaignId: string | null;
  worldId: string | null;
  asPlayers?: boolean;
  children: ReactNode;
};

export function LinkIndexProvider({ campaignId, worldId, asPlayers = false, children }: LinkIndexProviderProps) {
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
    campaignId ? { id: campaignId, asPlayers } : null,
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
        ...compendiumTargetsOf(compendium?.compendiumLinkTargets ?? [], pack),
      ],
      types: { loot: pack?.loot?.entryTypes ?? [], statblock: pack?.statblock?.entryTypes ?? [] },
      isCompendiumMissing: !compendium || (Boolean(compendium.rulePlugin) && !pack),
      locale,
    });
  }, [campaign, campaignId, compendium, locale, pack, routeWorldId, world]);

  const scope = campaignId ? LinkScopeKind.Campaign : worldId ? LinkScopeKind.World : LinkScopeKind.None;

  return (
    <RefreshLinksContext value={refresh}>
      <LinkIndexContext value={index}>
        <LinkScope scope={scope}>{children}</LinkScope>
      </LinkIndexContext>
    </RefreshLinksContext>
  );
}
