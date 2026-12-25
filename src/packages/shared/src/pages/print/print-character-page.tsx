import { useLingui } from '@lingui/react/macro';
import { ScrollText } from 'lucide-react';
import { useMemo } from 'react';
import { graphql } from 'react-relay';
import { useParams } from 'react-router';

import { ContentArea, ContentWidth } from '@lorewyrm/design-system';

import type { AddedEntry } from '../../characters/character-draft-of';
import { RuleSystemChanged } from '../../characters/rule-system-changed';
import { useCharacterLabels } from '../../characters/use-character-labels';
import { parsePlay } from '../../characters/use-character-play';
import { useCharacterState, useStoredCalculation } from '../../characters/use-character-state';
import { useLocale } from '../../i18n/locale-provider';
import { PrintCharacterSpells } from '../../print/print-character-spells';
import { PrintLayout } from '../../print/print-layout';
import { PrintMessage } from '../../print/print-message';
import { PrintCharacterSheet } from '../../print/sheet/print-character-sheet';
import { useFreshQuery } from '../../relay/use-fresh-query';
import { characterPath, charactersPath } from '../../routing/app-path';
import { RuleEntriesProvider } from '../../rule-engine/rule-entries/rule-entries-provider';
import { RulesBoundary } from '../../rule-engine/rules-boundary';
import { ResourceNotFound } from '../not-found/resource-not-found';
import type { printCharacterPageQuery } from './__generated__/printCharacterPageQuery.graphql';

const none: readonly AddedEntry[] = [];

type CharacterPrintProps = { campaignId: string | null; characterId: string; isOfSpells: boolean };

function CharacterPrint({ campaignId, characterId, isOfSpells }: CharacterPrintProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { characterName } = useCharacterLabels();
  const { campaign, character } = useFreshQuery<printCharacterPageQuery>(
    graphql`
      query printCharacterPageQuery($campaignId: ID!, $characterId: ID!, $inCampaign: Boolean!, $locale: String!) {
        campaign(id: $campaignId) @include(if: $inCampaign) {
          id
          ruleSystem {
            id
          }
        }
        character(id: $characterId) {
          id
          name
          viewerIsOwner
          state
          play
          additions {
            entryId
            role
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
          calculation {
            stats
            rolls(locale: $locale)
          }
          lockedOptions(locale: $locale) {
            entryId
          }
        }
      }
    `,
    { campaignId: campaignId ?? '', characterId, inCampaign: campaignId !== null, locale },
  );
  const savedPlay = character?.play;
  const play = useMemo(() => parsePlay(savedPlay), [savedPlay]);
  const state = useCharacterState(character?.state, play, character?.additions ?? none);
  const stored = useStoredCalculation(character?.calculation, (character?.lockedOptions.length ?? 0) > 0);

  if (!character || (campaignId && (!campaign || character.currentCampaign?.campaignId !== campaignId))) {
    return <ResourceNotFound backTo={charactersPath(campaignId)} backLabel={t`Back to the characters`} />;
  }
  if (campaign && campaign.ruleSystem.id !== character.ruleSystem.id) {
    return (
      <ContentArea width={ContentWidth.Form}>
        <RuleSystemChanged />
      </ContentArea>
    );
  }
  if (!state) {
    return (
      <PrintMessage
        icon={<ScrollText />}
        title={t`This character is not finished yet`}
        description={t`Finish it first, then you can print it.`}
      />
    );
  }

  const openCampaignId = character.currentCampaign?.viewerCanOpen ? character.currentCampaign.campaignId : null;
  const printed = { name: characterName(character.name), character: state, stored };
  return (
    <RulesBoundary plugin={character.rulePlugin} needsClientUpdate={character.rulePluginNeedsClientUpdate}>
      {(rules) => (
        <RuleEntriesProvider
          systemId={character.ruleSystem.id}
          campaignId={openCampaignId}
          onlyAssigned={!character.viewerIsOwner}
          pack={rules.pack}
          replacedEntries={rules.replacedEntries}
        >
          {isOfSpells ? (
            <PrintCharacterSpells
              {...rules}
              {...printed}
              campaignId={openCampaignId}
              viewerIsOwner={character.viewerIsOwner}
            />
          ) : (
            <PrintCharacterSheet {...rules} {...printed} />
          )}
        </RuleEntriesProvider>
      )}
    </RulesBoundary>
  );
}

function CharacterPrintPage({ isOfSpells }: { isOfSpells: boolean }) {
  const { campaignId = null, characterId = '' } = useParams();

  return (
    <PrintLayout backTo={characterPath(campaignId, characterId)}>
      <CharacterPrint key={characterId} campaignId={campaignId} characterId={characterId} isOfSpells={isOfSpells} />
    </PrintLayout>
  );
}

export function PrintCharacterPage() {
  return <CharacterPrintPage isOfSpells={false} />;
}

export function PrintCharacterSpellsPage() {
  return <CharacterPrintPage isOfSpells />;
}
