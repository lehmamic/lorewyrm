import type { ReactNode } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { OwnBooksContext } from '../compendium/own-books-context';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import type { ReplacedEntry } from '../rule-engine/rule-entries/rule-entry';
import { PublishDetailsScope } from '../side-tools/details/details-scope';

type CharacterRulesScopeProps = {
  systemId: string;
  campaign: { readonly campaignId: string; readonly viewerCanOpen: boolean } | null | undefined;
  viewerIsOwner: boolean;
  pack: PluginPack;
  replacedEntries: readonly ReplacedEntry[];
  children: ReactNode;
};

export function CharacterRulesScope({
  systemId,
  campaign,
  viewerIsOwner,
  pack,
  replacedEntries,
  children,
}: CharacterRulesScopeProps) {
  const campaignId = campaign?.viewerCanOpen ? campaign.campaignId : null;

  return (
    <RuleEntriesProvider
      systemId={systemId}
      campaignId={campaignId}
      onlyAssigned={!viewerIsOwner}
      pack={pack}
      replacedEntries={replacedEntries}
    >
      <OwnBooksContext value={viewerIsOwner}>
        <PublishDetailsScope campaignId={campaignId}>{children}</PublishDetailsScope>
      </OwnBooksContext>
    </RuleEntriesProvider>
  );
}
