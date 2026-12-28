import { useLingui } from '@lingui/react/macro';
import { LibraryBig } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { EmptyState, SearchInput, Select } from '@lorewyrm/design-system';

import { useIsAdministrator } from '../../account/use-is-administrator';
import { parseEntryTypeDefinition } from '../../compendium/parse-entry-type-definition';
import { searchableSystems } from '../../compendium/searchable-systems';
import { useEntryTypeLabels } from '../../compendium/use-entry-type-labels';
import { useLocale } from '../../i18n/locale-provider';
import { useSearchDraft } from '../../routing/url-state';
import { RuleSystemSelect } from '../../rule-systems/rule-system-select';
import type { compendiumToolSearchCampaignQuery } from './__generated__/compendiumToolSearchCampaignQuery.graphql';
import type { compendiumToolSearchFiltersQuery } from './__generated__/compendiumToolSearchFiltersQuery.graphql';
import type { compendiumToolSearchSystemsQuery } from './__generated__/compendiumToolSearchSystemsQuery.graphql';
import { CompendiumToolList } from './compendium-tool-list';
import { ToolSearchFilters, ToolSearchResults, ToolSearchRoot } from './compendium-tool-search.styled';

type Scope = { campaignId: string | null; systemId: string };

const allTypes = 'all';

function NoContent() {
  const { t } = useLingui();

  return (
    <EmptyState
      icon={<LibraryBig />}
      title={t`The compendium is empty`}
      description={t`There is no content for this rule system yet.`}
    />
  );
}

function ScopeSearch({ scope }: { scope: Scope }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { typePluralLabel } = useEntryTypeLabels();
  const [search, setSearch] = useState('');
  const [type, setType] = useState(allTypes);
  const [draft, setDraft] = useSearchDraft(search, setSearch);
  const shownSearch = useDeferredValue(search);
  const shownType = useDeferredValue(type);
  const { compendiumFilters } = useLazyLoadQuery<compendiumToolSearchFiltersQuery>(
    graphql`
      query compendiumToolSearchFiltersQuery($systemId: String!, $campaignId: ID, $locale: String!) {
        compendiumFilters(systemId: $systemId, campaignId: $campaignId, locale: $locale) {
          types {
            type
            listedCount
            typeDefinition
          }
        }
      }
    `,
    { ...scope, locale },
    { fetchPolicy: 'store-or-network' },
  );

  if (compendiumFilters.types.length === 0) {
    return <NoContent />;
  }

  return (
    <>
      <ToolSearchFilters>
        <SearchInput
          value={draft}
          onValueChange={setDraft}
          placeholder={t`Search by name`}
          aria-label={t`Search the compendium`}
          clearLabel={t`Clear the search`}
        />
        <Select
          aria-label={t`Entry type`}
          value={type}
          onValueChange={setType}
          options={[
            { value: allTypes, label: t`All types` },
            ...compendiumFilters.types.map(({ type, listedCount, typeDefinition }) => ({
              value: type,
              label: `${typePluralLabel(type, parseEntryTypeDefinition(typeDefinition))} (${listedCount})`,
            })),
          ]}
        />
      </ToolSearchFilters>
      <ToolSearchResults aria-busy={shownSearch !== search || shownType !== type}>
        <CompendiumToolList {...scope} type={shownType === allTypes ? null : shownType} search={shownSearch} />
      </ToolSearchResults>
    </>
  );
}

function CampaignSearch({ campaignId }: { campaignId: string }) {
  const { campaign } = useLazyLoadQuery<compendiumToolSearchCampaignQuery>(
    graphql`
      query compendiumToolSearchCampaignQuery($id: ID!) {
        campaign(id: $id) {
          id
          ruleSystem {
            id
          }
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );

  return campaign ? (
    <ScopeSearch key={campaign.ruleSystem.id} scope={{ campaignId, systemId: campaign.ruleSystem.id }} />
  ) : (
    <NoContent />
  );
}

function SystemSearch() {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const { myCampaigns, ruleSystems } = useLazyLoadQuery<compendiumToolSearchSystemsQuery>(
    graphql`
      query compendiumToolSearchSystemsQuery {
        myCampaigns {
          id
          ruleSystem {
            id
          }
        }
        ruleSystems {
          id
          name
          status
          officialSettings
        }
      }
    `,
    {},
    { fetchPolicy: 'store-or-network' },
  );
  const systems = searchableSystems(myCampaigns, ruleSystems, isAdministrator);
  const systemId = systems.find(({ id }) => id === chosenId)?.id ?? systems[0]?.id;

  if (!systemId) {
    return <NoContent />;
  }

  return (
    <>
      {systems.length > 1 && (
        <RuleSystemSelect aria-label={t`Rule system`} systems={systems} value={systemId} onValueChange={setChosenId} />
      )}
      <ScopeSearch key={systemId} scope={{ campaignId: null, systemId }} />
    </>
  );
}

export function CompendiumToolSearch({ campaignId }: { campaignId: string | null }) {
  return <ToolSearchRoot>{campaignId ? <CampaignSearch campaignId={campaignId} /> : <SystemSearch />}</ToolSearchRoot>;
}
