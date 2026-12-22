import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { NavLink } from 'react-router';

import { Button, ButtonVariant, ControlSize, SearchInput, Text, TextColor } from '@dm-tool/design-system';

import { ArticleStatusDot } from '../articles/article-status-dot';
import { ReleasedMarker } from '../articles/released-marker';
import { TreeMarkers } from '../articles/released-marker.styled';
import { campaignNpcsPath } from '../routing/app-path';
import { listSearchSchema, urlSearchOf, useSearchField, useUrlState } from '../routing/url-state';
import type { npcList_npcs$key } from './__generated__/npcList_npcs.graphql';
import { NpcItem, NpcItemDetail, NpcItemName, NpcItems, NpcNoMatch } from './npc-list.styled';

export type NpcListProps = {
  campaignId: string;
  npcs: npcList_npcs$key;
  canEdit: boolean;
  onNew: () => void;
};

export function NpcList({ campaignId, npcs: npcsKey, canEdit, onNew }: NpcListProps) {
  const { t } = useLingui();
  const [state, change] = useUrlState(listSearchSchema);
  const [search, setSearch] = useSearchField(state.search, change);
  const linkSearch = urlSearchOf(listSearchSchema, { search });
  const npcs = useFragment(
    graphql`
      fragment npcList_npcs on NpcSummary @relay(plural: true) {
        articleId
        name
        status
        isReleased
        role
        affiliation
        residence
      }
    `,
    npcsKey,
  );
  const text = search.trim().toLowerCase();
  const visible = npcs
    .map((npc) => ({ ...npc, details: [npc.role, npc.affiliation, npc.residence].filter((detail) => detail != null) }))
    .filter(({ name, details }) => [name, ...details].some((value) => value.toLowerCase().includes(text)));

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
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder={t`Name, role, faction or place`}
          aria-label={t`Search NPCs`}
          clearLabel={t`Clear the search`}
        />
      )}
      {npcs.length === 0 && <Text color={TextColor.Muted}>{t`No NPCs yet.`}</Text>}
      {npcs.length > 0 && visible.length === 0 && (
        <NpcNoMatch>
          <Text color={TextColor.Muted}>{t`No NPC matches.`}</Text>
          <Button size={ControlSize.Small} onClick={() => setSearch('')}>
            {t`Show all NPCs`}
          </Button>
        </NpcNoMatch>
      )}
      {visible.length > 0 && (
        <NpcItems aria-label={t`NPCs`}>
          {visible.map(({ articleId, name, status, isReleased, details }) => (
            <NpcItem key={articleId}>
              <NavLink to={campaignNpcsPath(campaignId, articleId, linkSearch)}>
                <NpcItemName>
                  {name}
                  {canEdit && (
                    <TreeMarkers>
                      {isReleased && <ReleasedMarker />}
                      <ArticleStatusDot status={status} />
                    </TreeMarkers>
                  )}
                </NpcItemName>
                {details.length > 0 && <NpcItemDetail>{details.join(' · ')}</NpcItemDetail>}
              </NavLink>
            </NpcItem>
          ))}
        </NpcItems>
      )}
    </>
  );
}
