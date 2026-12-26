import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { AvatarSize } from '@lorewyrm/design-system';

import { CharacterSheet } from '../character-sheet/character-sheet';
import { DetailsEditingProvider } from '../character-sheet/details-editing-context';
import { BookScopeContext, bookScopeOf } from '../compendium/book-scope';
import { useLocale } from '../i18n/locale-provider';
import { CharacterLinkIndex } from '../links/character-link-index';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { PeekFrame, PeekNotFound } from '../links/peek-frame';
import { characterPath } from '../routing/app-path';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import { PassDetailsScope } from '../side-tools/details/details-scope';
import type { characterPeekQuery } from './__generated__/characterPeekQuery.graphql';
import { AdditionsProvider } from './additions-context';
import { CharacterAvatar } from './character-avatar';
import { characterDraftOf } from './character-draft-of';
import { CharacterFacts } from './character-facts';
import { PeekCharacter, PeekIdentity } from './character-peek.styled';
import { CharacterStatusBadge } from './character-status-badge';
import { RuleSystemChanged } from './rule-system-changed';
import { useCharacterLabels } from './use-character-labels';
import { parsePlay } from './use-character-play';
import { useStoredCalculation } from './use-character-state';

export function CharacterPeek({ id, campaignId }: { id: string; campaignId: string | null }) {
  const { locale } = useLocale();
  const { characterName } = useCharacterLabels();
  const { campaign, character } = useLazyLoadQuery<characterPeekQuery>(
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
          state
          play
          aliases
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
            note
            isFromGameMaster
          }
          calculation {
            stats
            rolls(locale: $locale)
          }
          lockedOptions(locale: $locale) {
            entryId
          }
          ...characterAvatar_character
          ...characterFacts_character
        }
      }
    `,
    { campaignId: campaignId ?? '', characterId: id, inCampaign: campaignId !== null, locale },
    { fetchPolicy: 'store-and-network' },
  );
  const characterCampaignId = character?.currentCampaign?.viewerCanOpen ? character.currentCampaign.campaignId : null;
  const state = character?.state ?? character?.draft?.state;
  const additions = character?.additions;
  const play = character?.play;
  const values = useMemo(
    () => (state ? characterDraftOf(state, parsePlay(play), additions ?? []) : null),
    [additions, play, state],
  );
  const stored = useStoredCalculation(character?.calculation, (character?.lockedOptions.length ?? 0) > 0);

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
                          <AdditionsProvider value={character.additions}>
                            <DetailsEditingProvider value={{ kind: 'readOnly', aliases: character.aliases }}>
                              <CharacterSheet {...rules} character={values} stored={stored} headingLevel={3} />
                            </DetailsEditingProvider>
                          </AdditionsProvider>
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
