import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { NavLink } from 'react-router';

import { Button, ButtonVariant, ControlSize, SearchInput, Text, TextColor } from '@lorewyrm/design-system';

import { campaignStatblocksPath } from '../routing/app-path';
import { listSearchSchema, urlSearchOf, useSearchField, useUrlState } from '../routing/url-state';
import { StatblockItem, StatblockItemDetail, StatblockItems } from './statblock-list.styled';

export type StatblockListItem = { id: string; name: string; summary: string | null; baseName: string | null };

export type StatblockListProps = {
  campaignId: string;
  statblocks: readonly StatblockListItem[];
  onNew: () => void;
};

export function StatblockList({ campaignId, statblocks, onNew }: StatblockListProps) {
  const { t } = useLingui();
  const [state, change] = useUrlState(listSearchSchema);
  const [filter, setFilter] = useSearchField(state.search, change);
  const linkSearch = urlSearchOf(listSearchSchema, { search: filter });
  const text = filter.trim().toLowerCase();
  const visible = statblocks.filter(({ name }) => name.toLowerCase().includes(text));

  return (
    <>
      <Button size={ControlSize.Small} variant={ButtonVariant.Primary} iconStart={<Plus aria-hidden />} onClick={onNew}>
        {t`New stat block`}
      </Button>
      {statblocks.length > 0 && (
        <SearchInput
          value={filter}
          onValueChange={setFilter}
          placeholder={t`Filter`}
          aria-label={t`Filter stat blocks`}
          clearLabel={t`Clear the filter`}
        />
      )}
      {visible.length > 0 ? (
        <StatblockItems aria-label={t`Stat blocks`}>
          {visible.map(({ id, name, summary, baseName }) => {
            const detail = [summary, baseName && t`Based on ${baseName}`].filter(Boolean).join(' \u00b7 ');

            return (
              <StatblockItem key={id}>
                <NavLink to={campaignStatblocksPath(campaignId, id, linkSearch)}>
                  <span>{name}</span>
                  {detail && <StatblockItemDetail>{detail}</StatblockItemDetail>}
                </NavLink>
              </StatblockItem>
            );
          })}
        </StatblockItems>
      ) : (
        <Text color={TextColor.Muted}>{text ? t`No stat block matches.` : t`No stat blocks yet.`}</Text>
      )}
    </>
  );
}
