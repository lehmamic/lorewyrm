import { fetchQuery, graphql } from 'react-relay';
import type { Environment } from 'relay-runtime';

import type { EntryFilter } from '@lorewyrm/plugin-api';

import type { Locale } from '../../i18n/locale';
import type { loadRuleEntriesByIdsQuery } from './__generated__/loadRuleEntriesByIdsQuery.graphql';
import type { loadRuleEntriesQuery } from './__generated__/loadRuleEntriesQuery.graphql';
import type { RuleEntry } from './rule-entry';
import { toRuleEntry } from './to-rule-entry';

export type RuleEntryScope = {
  systemId: string;
  campaignId: string | null;
  onlyAssigned: boolean;
  onlyUnlocked: boolean;
  locale: Locale;
};

const pageSize = 200;

const byFilterQuery = graphql`
  query loadRuleEntriesQuery(
    $systemId: String!
    $campaignId: ID
    $onlyAssigned: Boolean!
    $onlyUnlocked: Boolean!
    $types: [String!]
    $tags: [String!]
    $anyTags: [String!]
    $count: Int!
    $cursor: String
    $locale: String!
  ) {
    compendiumEntries(
      systemId: $systemId
      campaignId: $campaignId
      includeOwnBooks: true
      onlyAssigned: $onlyAssigned
      onlyUnlocked: $onlyUnlocked
      types: $types
      tags: $tags
      anyTags: $anyTags
      first: $count
      after: $cursor
      locale: $locale
    ) {
      nodes {
        ...toRuleEntry_entry
      }
      pageInfo {
        endCursor
        hasNextPage
      }
    }
  }
`;

const byIdsQuery = graphql`
  query loadRuleEntriesByIdsQuery(
    $ids: [String!]!
    $campaignId: ID
    $onlyAssigned: Boolean!
    $onlyUnlocked: Boolean!
    $locale: String!
  ) {
    compendiumEntriesByIds(
      ids: $ids
      campaignId: $campaignId
      includeOwnBooks: true
      onlyAssigned: $onlyAssigned
      onlyUnlocked: $onlyUnlocked
      locale: $locale
    ) {
      ...toRuleEntry_entry
    }
  }
`;

export async function loadRuleEntries(
  environment: Environment,
  { systemId, campaignId, onlyAssigned, onlyUnlocked, locale }: RuleEntryScope,
  { types, tags, anyTags }: EntryFilter,
): Promise<RuleEntry[]> {
  const found: RuleEntry[] = [];
  let cursor: string | null = null;
  do {
    const page: loadRuleEntriesQuery['response'] | undefined = await fetchQuery<loadRuleEntriesQuery>(
      environment,
      byFilterQuery,
      { systemId, campaignId, onlyAssigned, onlyUnlocked, types, tags, anyTags, count: pageSize, cursor, locale },
    ).toPromise();
    const entries: loadRuleEntriesQuery['response']['compendiumEntries'] = page?.compendiumEntries;
    found.push(...(entries?.nodes ?? []).map((node) => toRuleEntry(node, locale)));
    cursor = entries?.pageInfo.hasNextPage ? (entries.pageInfo.endCursor ?? null) : null;
  } while (cursor !== null);
  return found;
}

export async function loadRuleEntriesByIds(
  environment: Environment,
  { campaignId, onlyAssigned, onlyUnlocked, locale }: RuleEntryScope,
  ids: readonly string[],
): Promise<RuleEntry[]> {
  const batches = Array.from({ length: Math.ceil(ids.length / pageSize) }, (_, index) =>
    ids.slice(index * pageSize, (index + 1) * pageSize),
  );
  const pages = await Promise.all(
    batches.map((batch) =>
      fetchQuery<loadRuleEntriesByIdsQuery>(environment, byIdsQuery, {
        ids: batch,
        campaignId,
        onlyAssigned,
        onlyUnlocked,
        locale,
      }).toPromise(),
    ),
  );
  return pages.flatMap((page) => (page?.compendiumEntriesByIds ?? []).map((node) => toRuleEntry(node, locale)));
}
