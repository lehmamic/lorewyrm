import { useMemo, useState } from 'react';
import { graphql } from 'react-relay';

import { AvatarSize } from '@lorewyrm/design-system';

import { AppCommandsProvider } from '../app-commands/app-commands-context';
import { CharacterSheet } from '../character-sheet/character-sheet';
import { DetailsEditingProvider } from '../character-sheet/details-editing-context';
import { BookScopeContext, bookScopeOf } from '../compendium/book-scope';
import { useLocale } from '../i18n/locale-provider';
import { CharacterLinkIndex } from '../links/character-link-index';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { PeekFrame, PeekNotFound } from '../links/peek-frame';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { characterPath } from '../routing/app-path';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import { PassDetailsScope } from '../side-tools/details/details-scope';
import type { characterPeekQuery } from './__generated__/characterPeekQuery.graphql';
import { CharacterAvatar } from './character-avatar';
import { characterDraftOf } from './character-draft-of';
import { CharacterFacts } from './character-facts';
import { PeekCharacter, PeekIdentity } from './character-peek.styled';
import { CharacterPlaySheet } from './character-play-sheet';
import { isFormerCharacter } from './character-status';
import { CharacterStatusBadge } from './character-status-badge';
import { MigrationHoldAlert } from './migration-hold-alert';
import { RuleSystemChanged } from './rule-system-changed';
import { useCharacterLabels } from './use-character-labels';

const offersNoAliases = () => () => undefined;

export function CharacterPeek({ id, campaignId }: { id: string; campaignId: string | null }) {
  const { locale } = useLocale();
  const { characterName } = useCharacterLabels();
  const [tab, setTab] = useState<string | null>(null);
  const { campaign, character } = useRevisitedQuery<characterPeekQuery>(
    graphql`
      query characterPeekQuery($campaignId: ID!, $characterId: ID!, $inCampaign: Boolean!, $locale: String!) {
        campaign(id: $campaignId) @include(if: $inCampaign) {
          id
          ruleSystem {
            id
          }
        }
        character(id: $characterId) {
          id
          name
          status
          viewerIsOwner
          viewerCanEdit
          state
          aliases
          migrationHold {
            ...migrationHoldAlert_hold
          }
          ruleSystem {
            id
          }
          rulePlugin {
            ...rulesBoundary_plugin
          }
          rulePluginNeedsClientUpdate
          currentCampaign {
            campaignId
            viewerCanOpen
          }
          draft {
            state
          }
          additions {
            entryId
            role
          }
          ...characterAvatar_character
          ...characterFacts_character
          ...characterPlaySheet_character
        }
      }
    `,
    { campaignId: campaignId ?? '', characterId: id, inCampaign: campaignId !== null, locale },
  );
  const characterCampaignId = character?.currentCampaign?.viewerCanOpen ? character.currentCampaign.campaignId : null;
  const state = character?.state ?? character?.draft?.state;
  const additions = character?.additions;
  const values = useMemo(
    () => (state ? characterDraftOf(state, undefined, additions ?? []) : null),
    [additions, state],
  );

  if (!character) {
    return <PeekNotFound />;
  }

  return (
    <PeekFrame title={characterName(character.name)} path={characterPath(campaignId, id)}>
      <LinkScope self={{ kind: LinkKind.Character, id }}>
        <PeekCharacter>
          <PeekIdentity>
            <CharacterAvatar character={character} size={AvatarSize.Large} />
            <CharacterStatusBadge status={character.status} />
          </PeekIdentity>
          <CharacterFacts character={character} inCampaign={campaignId !== null} />
          {character.viewerCanEdit && <MigrationHoldAlert hold={character.migrationHold} />}
          {campaign && campaign.ruleSystem.id !== character.ruleSystem.id ? (
            <RuleSystemChanged />
          ) : (
            <RulesBoundary plugin={character.rulePlugin} needsClientUpdate={character.rulePluginNeedsClientUpdate}>
              {(rules) =>
                values && (
                  <RuleEntriesProvider
                    systemId={character.ruleSystem.id}
                    campaignId={characterCampaignId}
                    onlyAssigned={!character.viewerIsOwner}
                    pack={rules.pack}
                    pluginId={rules.pluginId}
                    replacedEntries={rules.replacedEntries}
                  >
                    <BookScopeContext value={bookScopeOf(character.viewerIsOwner)}>
                      <CharacterLinkIndex
                        systemId={character.ruleSystem.id}
                        campaignId={characterCampaignId}
                        pack={rules.pack}
                      >
                        <PassDetailsScope campaignId={characterCampaignId}>
                          <AppCommandsProvider>
                            {character.state ? (
                              <CharacterPlaySheet
                                {...rules}
                                character={character}
                                isPlayable={character.viewerCanEdit && !isFormerCharacter(character.status)}
                                isProcessing={false}
                                headingLevel={3}
                                activeTab={tab}
                                onTabChange={setTab}
                                onShowSection={setTab}
                                onOffersAliases={offersNoAliases}
                              />
                            ) : (
                              <DetailsEditingProvider value={{ kind: 'readOnly', aliases: character.aliases }}>
                                <CharacterSheet {...rules} character={values} headingLevel={3} />
                              </DetailsEditingProvider>
                            )}
                          </AppCommandsProvider>
                        </PassDetailsScope>
                      </CharacterLinkIndex>
                    </BookScopeContext>
                  </RuleEntriesProvider>
                )
              }
            </RulesBoundary>
          )}
        </PeekCharacter>
      </LinkScope>
    </PeekFrame>
  );
}
