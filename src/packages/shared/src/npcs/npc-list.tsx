import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { NavLink } from 'react-router';

import { Button, ButtonVariant, ControlSize, SearchInput, Select, Text, TextColor } from '@lorewyrm/design-system';

import { ArticleStatusDot } from '../articles/article-status-dot';
import { ArticleStatusFilter, matchesStatusFilter } from '../articles/article-status-filter';
import { ArticleStatusFilterSelect } from '../articles/article-status-filter-select';
import { useLocale } from '../i18n/locale-provider';
import { ListGroups, ListNoMatch, StackedListControls } from '../lists/list-controls.styled';
import { ListGroup } from '../lists/list-group';
import { groupByTarget, knownFilter, matchesFilter, targetsOf } from '../lists/list-target';
import { ListTargetFilter } from '../lists/list-target-filter';
import { campaignNpcsPath } from '../routing/app-path';
import { urlSearchOf, useSearchField, useUrlState } from '../routing/url-state';
import type { npcList_npcs$data, npcList_npcs$key } from './__generated__/npcList_npcs.graphql';
import { NpcItem, NpcItemDetail, NpcItemName, NpcItems, NpcItemSummary } from './npc-list.styled';
import { NpcGrouping, npcListSchema } from './npc-list-schema';

export type NpcListProps = {
  campaignId: string;
  npcs: npcList_npcs$key;
  canEdit: boolean;
  onNew: () => void;
};

type Npc = npcList_npcs$data[number];

const parentsOf = ({ parent }: Npc) => (parent ? [{ id: parent.articleId, name: parent.name }] : []);
const detailsOf = ({ role, faction, location }: Npc) => [role, faction, location].filter((detail) => detail != null);

export function NpcList({ campaignId, npcs: npcsKey, canEdit, onNew }: NpcListProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const [state, change] = useUrlState(npcListSchema);
  const [search, setSearch] = useSearchField(state.search, change);
  const linkSearch = urlSearchOf(npcListSchema, { ...state, search });
  const npcs = useFragment(
    graphql`
      fragment npcList_npcs on NpcSummary @relay(plural: true) {
        articleId
        name
        summary
        status
        role
        faction
        location
        searchTexts
        parent {
          articleId
          name
        }
      }
    `,
    npcsKey,
  );
  const parents = targetsOf(npcs, parentsOf, locale);
  const parent = knownFilter(state.parent, parents);
  const isGrouped = state.grouping === NpcGrouping.Parent;
  const status = canEdit ? state.status : ArticleStatusFilter.All;
  const text = search.trim().toLowerCase();
  const visible = npcs.filter(
    (npc) =>
      matchesFilter(parentsOf(npc), parent) &&
      matchesStatusFilter(npc.status, status) &&
      [npc.name, ...detailsOf(npc), npc.parent?.name, npc.summary, ...npc.searchTexts].some((value) =>
        value?.toLowerCase().includes(text),
      ),
  );

  const showAll = () => {
    setSearch('');
    change({ search: '', parent: null, status: ArticleStatusFilter.All });
  };

  const items = (listed: readonly Npc[], label: { 'aria-label': string } | { 'aria-labelledby': string }) => (
    <NpcItems {...label}>
      {listed.map((npc) => {
        const { articleId, name, status, summary } = npc;
        const details = detailsOf(npc);
        const parentName = npc.parent?.name;

        return (
          <NpcItem key={articleId}>
            <NavLink to={campaignNpcsPath(campaignId, articleId, linkSearch)}>
              <NpcItemName>
                {name}
                {canEdit && <ArticleStatusDot status={status} />}
              </NpcItemName>
              {details.length > 0 && <NpcItemDetail>{details.join(' · ')}</NpcItemDetail>}
              {parentName && !isGrouped && <NpcItemDetail>{t`Belongs to ${parentName}`}</NpcItemDetail>}
              {summary && <NpcItemSummary>{summary}</NpcItemSummary>}
            </NavLink>
          </NpcItem>
        );
      })}
    </NpcItems>
  );

  return (
    <>
      {canEdit && (
        <Button
          size={ControlSize.Small}
          variant={ButtonVariant.Primary}
          iconStart={<Plus aria-hidden />}
          onClick={onNew}
        >
          {t`New NPC`}
        </Button>
      )}
      {npcs.length > 0 && (
        <>
          <SearchInput
            value={search}
            onValueChange={setSearch}
            placeholder={t`Name, role, place or text`}
            aria-label={t`Search NPCs`}
            clearLabel={t`Clear the search`}
          />
          <StackedListControls>
            <ListTargetFilter
              label={t`Filter by «Belongs to»`}
              allLabel={t`All NPCs`}
              noneLabel={t`Belongs to nothing`}
              searchLabel={t`Search articles`}
              targets={parents}
              value={parent}
              onValueChange={(next) => change({ parent: next })}
            />
            {canEdit && <ArticleStatusFilterSelect value={status} onValueChange={(next) => change({ status: next })} />}
            <Select
              size={ControlSize.Small}
              aria-label={t`Group by`}
              options={[
                { value: NpcGrouping.None, label: t`No groups` },
                { value: NpcGrouping.Parent, label: t`Grouped by «Belongs to»` },
              ]}
              value={state.grouping}
              onValueChange={(next) => change({ grouping: next as NpcGrouping })}
            />
          </StackedListControls>
        </>
      )}
      {npcs.length === 0 && <Text color={TextColor.Muted}>{t`No NPCs yet.`}</Text>}
      {npcs.length > 0 && visible.length === 0 && (
        <ListNoMatch>
          <Text color={TextColor.Muted}>{t`No NPC matches.`}</Text>
          <Button size={ControlSize.Small} onClick={showAll}>
            {t`Show all NPCs`}
          </Button>
        </ListNoMatch>
      )}
      {visible.length > 0 && !isGrouped && items(visible, { 'aria-label': t`NPCs` })}
      {visible.length > 0 && isGrouped && (
        <ListGroups>
          {groupByTarget(visible, parentsOf, locale).map(({ target, items: grouped }) => (
            <ListGroup key={target?.id ?? ''} name={target?.name ?? t`Belongs to nothing`} count={grouped.length}>
              {(headingId) => items(grouped, { 'aria-labelledby': headingId })}
            </ListGroup>
          ))}
        </ListGroups>
      )}
    </>
  );
}
