import type { ReactNode } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { BookScopeContext, bookScopeOf } from '../compendium/book-scope';
import { CharacterLinkIndex } from '../links/character-link-index';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import type { ReplacedEntry } from '../rule-engine/rule-entries/rule-entry';
import { PublishDetailsScope } from '../side-tools/details/details-scope';

type CharacterRulesScopeProps = {
  systemId: string;
  campaign: { readonly campaignId: string; readonly viewerCanOpen: boolean } | null | undefined;
  viewerIsOwner: boolean;
  pack: PluginPack;
  pluginId: string | null;
  replacedEntries: readonly ReplacedEntry[];
  children: ReactNode;
};

export function CharacterRulesScope({
  systemId,
  campaign,
  viewerIsOwner,
  pack,
  pluginId,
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
      pluginId={pluginId}
      replacedEntries={replacedEntries}
    >
      <BookScopeContext value={bookScopeOf(viewerIsOwner)}>
        <CharacterLinkIndex systemId={systemId} campaignId={campaignId} pack={pack}>
          <PublishDetailsScope campaignId={campaignId}>{children}</PublishDetailsScope>
        </CharacterLinkIndex>
      </BookScopeContext>
    </RuleEntriesProvider>
  );
}
