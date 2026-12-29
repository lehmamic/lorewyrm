import { type ReactNode, useMemo, useState } from 'react';
import { graphql, useSubscribeToInvalidationState } from 'react-relay';
import { useLocation } from 'react-router';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { useBookArguments } from '../compendium/book-scope';
import { useLocale } from '../i18n/locale-provider';
import { useQuietQuery } from '../relay/use-quiet-query';
import { LoadStatus } from '../rule-engine/rule-entries/load-status';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useLocalize } from '../rule-engine/use-localize';
import type { characterLinkIndexQuery } from './__generated__/characterLinkIndexQuery.graphql';
import { LinkScopeKind } from './can-link';
import { compendiumTargetsOf, packTextsOf, unlistedIds } from './compendium-targets';
import { createLinkIndex } from './link-index';
import { LinkIndexContext, useLinkIndex } from './link-index-context';
import { LinkKind } from './link-kind';
import { LinkScope, useLinkRules } from './link-scope';

export type CharacterLinkIndexProps = {
  systemId: string;
  campaignId: string | null;
  pack: PluginPack;
  children: ReactNode;
};

export function CharacterLinkIndex({ systemId, campaignId, pack, children }: CharacterLinkIndexProps) {
  const { locale } = useLocale();
  const { pathname } = useLocation();
  const books = useBookArguments();
  const outer = useLinkIndex();
  const rules = useLinkRules();
  const ruleEntries = useRuleEntries();
  const localize = useLocalize();
  const [invalidationCount, setInvalidationCount] = useState(0);

  useSubscribeToInvalidationState([], () => setInvalidationCount((count) => count + 1));

  const loaded = useQuietQuery<characterLinkIndexQuery>(
    graphql`
      query characterLinkIndexQuery(
        $systemId: String!
        $campaignId: ID
        $includeOwnBooks: Boolean!
        $onlyAssigned: Boolean!
        $locale: String!
      ) {
        compendiumLinkTargets(
          systemId: $systemId
          campaignId: $campaignId
          includeOwnBooks: $includeOwnBooks
          onlyAssigned: $onlyAssigned
          locale: $locale
        ) {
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
    `,
    { systemId, campaignId, ...books, locale },
    `${invalidationCount}`,
    pathname,
  );
  const listed = loaded?.compendiumLinkTargets;
  const unlisted = useMemo(() => (listed ? unlistedIds(pack, listed) : []), [listed, pack]);
  const areUnlistedKnown = useLoadRuleEntries(unlisted) === LoadStatus.Ready;
  const packEntries = useMemo(() => new Map(pack.entries.map((entry) => [entry.id, entry])), [pack]);
  const packTargets = useMemo(
    () =>
      (areUnlistedKnown ? unlisted : []).flatMap((id) => {
        const found = ruleEntries?.find(id);
        const own = packEntries.get(id);
        return found?.isOpen
          ? [
              {
                entryId: found.entry.id,
                replacedIds: found.replacedIds ?? [],
                type: found.entry.type,
                name: localize(found.entry.name),
                texts: packTextsOf(found.entry.name, own),
              },
            ]
          : [];
      }),
    [areUnlistedKnown, localize, packEntries, ruleEntries, unlisted],
  );
  const index = useMemo(
    () =>
      createLinkIndex({
        campaignId: outer?.campaignId ?? null,
        worldId: outer?.worldId ?? null,
        targets: [
          ...(outer?.targets.filter((target) => target.kind !== LinkKind.Compendium) ?? []),
          ...compendiumTargetsOf([...(listed ?? []), ...packTargets], pack),
        ],
        types: { loot: pack.loot?.entryTypes ?? [], statblock: pack.statblock?.entryTypes ?? [] },
        locale,
      }),
    [listed, locale, outer, pack, packTargets],
  );
  const isCampaignOfPage = campaignId !== null && outer?.campaignId === campaignId;

  return (
    <LinkIndexContext value={index}>
      <LinkScope scope={isCampaignOfPage ? rules.scope : LinkScopeKind.Compendium} self={rules.self ?? undefined}>
        {children}
      </LinkScope>
    </LinkIndexContext>
  );
}
