import { useLingui } from '@lingui/react/macro';
import { CalendarPlus } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, readInlineData } from 'react-relay';

import {
  Badge,
  Button,
  Card,
  ControlSize,
  Heading,
  HeadingSize,
  Text,
  TextColor,
  TextSize,
  Tone,
} from '@lorewyrm/design-system';
import type { CharacterPlay, Holding, PluginPack } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { FacilityLines } from '../character-sheet/holding/facility-lines';
import {
  dueTurns,
  entriesOfHolding,
  hasHolding,
  HoldingLink,
  linkBetween,
  nextTurn,
  takenTurns,
} from '../character-sheet/holding/holding-state';
import { TurnHistory } from '../character-sheet/holding/turn-history';
import { type HoldingTexts, useHoldingTexts } from '../character-sheet/holding/use-holding-texts';
import { characterPath } from '../routing/app-path';
import { TextLink } from '../routing/text-link.styled';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import type { campaignHoldings_character$key } from './__generated__/campaignHoldings_character.graphql';
import { HoldingCardContent, HoldingCardHead, HoldingList, HoldingsToolbar } from './campaign-holdings.styled';
import { isFormerCharacter } from './character-status';
import { useCallTurns } from './use-call-turns';
import { useCharacterLabels } from './use-character-labels';
import { parsePlay } from './use-character-play';

export type HoldingCharacter = { id: string; name: string | null; play: CharacterPlay };

export function holdingsOf(characters: readonly campaignHoldings_character$key[]): HoldingCharacter[] {
  return characters
    .map((key) =>
      readInlineData(
        graphql`
          fragment campaignHoldings_character on Character @inline {
            id
            name
            status
            play
          }
        `,
        key,
      ),
    )
    .filter(({ status }) => !isFormerCharacter(status))
    .map(({ id, name, play }) => ({ id, name: name ?? null, play: parsePlay(play) }))
    .filter(({ play }) => hasHolding(play));
}

type CampaignHoldingsProps = {
  campaignId: string;
  characters: readonly HoldingCharacter[];
  pack: PluginPack;
  holding: Holding;
};

export function CampaignHoldings({ campaignId, characters, pack, holding }: CampaignHoldingsProps) {
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const texts = useHoldingTexts(holding, find);
  const { execute: callTurns, isProcessing } = useCallTurns();
  useLoadRuleEntries(characters.flatMap(({ play }) => entriesOfHolding(play)));
  const { characterName } = useCharacterLabels();
  const plural = texts.text(holding.plural);
  const named = useMemo(
    () => characters.map(({ id, name }) => ({ id, name: characterName(name) })),
    [characterName, characters],
  );

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'campaign.holdings.call-turns',
        title: t`${plural}: call a turn for all`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Change,
        icon: <CalendarPlus aria-hidden />,
        parameters: noParameters,
        isAvailable: !isProcessing,
        run: () => void callTurns(named),
      },
    ],
    [callTurns, isProcessing, named, plural, t],
  );
  useRegisterAppCommands(commands);

  return (
    <>
      <HoldingsToolbar>
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`You decide when a turn is due. The players take it on their sheet.`}
        </Text>
        <Button iconStart={<CalendarPlus aria-hidden />} isLoading={isProcessing} onClick={() => void callTurns(named)}>
          {t`Call a turn for all`}
        </Button>
      </HoldingsToolbar>
      <HoldingList aria-label={plural}>
        {characters.map((character) => (
          <HoldingCard
            key={character.id}
            campaignId={campaignId}
            character={character}
            others={characters}
            texts={texts}
            isProcessing={isProcessing}
            onCall={() => void callTurns(named.filter(({ id }) => id === character.id))}
          />
        ))}
      </HoldingList>
    </>
  );
}

type HoldingCardProps = {
  campaignId: string;
  character: HoldingCharacter;
  others: readonly HoldingCharacter[];
  texts: HoldingTexts;
  isProcessing: boolean;
  onCall: () => void;
};

function HoldingCard({ campaignId, character, others, texts, isProcessing, onCall }: HoldingCardProps) {
  const { t } = useLingui();
  const { characterName } = useCharacterLabels();
  const { play } = character;
  const name = characterName(character.name);
  const due = dueTurns(play);
  const number = nextTurn(play);
  const connected = others
    .filter((other) => other.id !== character.id && linkBetween(character, other) === HoldingLink.Connected)
    .map((other) => characterName(other.name))
    .join(', ');

  return (
    <li>
      <Card>
        <HoldingCardContent>
          <HoldingCardHead>
            <Heading level={2} size={HeadingSize.Medium}>
              <TextLink to={characterPath(campaignId, character.id)}>{name}</TextLink>
            </Heading>
            <Badge tone={due > 0 ? Tone.Warning : Tone.Neutral}>
              {due > 0 ? t`Turn ${number} is due` : t`No turn is due`}
            </Badge>
          </HoldingCardHead>
          {connected && <Text size={TextSize.Small}>{t`Connected with ${connected}`}</Text>}
          <FacilityLines label={t`Facilities of ${name}`} play={play} texts={texts} />
          <TurnHistory label={t`Turns of ${name}`} turns={takenTurns(play)} texts={texts} />
          <div>
            <Button
              size={ControlSize.Small}
              iconStart={<CalendarPlus aria-hidden />}
              aria-label={t`Call a turn for ${name}`}
              disabled={isProcessing}
              onClick={onCall}
            >
              {t`Call a turn`}
            </Button>
          </div>
        </HoldingCardContent>
      </Card>
    </li>
  );
}
