import { useLingui } from '@lingui/react/macro';
import { Link2, Unlink } from 'lucide-react';
import { useId, useRef } from 'react';
import { graphql } from 'react-relay';

import {
  Button,
  ButtonVariant,
  ControlSize,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  HeadingSize,
  Text,
  TextColor,
  TextElement,
  TextSize,
} from '@lorewyrm/design-system';
import type { CharacterPlay, Holding, PluginPack } from '@lorewyrm/plugin-api';

import { FacilityLines } from '../character-sheet/holding/facility-lines';
import { ButtonRow } from '../character-sheet/holding/holding.styled';
import { changePartner } from '../character-sheet/holding/holding-patches';
import { entriesOfHolding, hasHolding, HoldingLink, linkBetween } from '../character-sheet/holding/holding-state';
import { useHoldingTexts } from '../character-sheet/holding/use-holding-texts';
import { useSheetPlay } from '../character-sheet/sheet-play';
import type { SheetSectionLevel } from '../character-sheet/sheet-section';
import { SectionRoot } from '../character-sheet/sheet-section.styled';
import { LinkKind } from '../links/link-kind';
import { useOpenInPanel } from '../links/use-open-in-panel';
import { HeaderLineHeading } from '../plugin-display/header-line.styled';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { characterPath } from '../routing/app-path';
import { TextLink } from '../routing/text-link.styled';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import type { holdingPartnersQuery } from './__generated__/holdingPartnersQuery.graphql';
import { isFormerCharacter } from './character-status';
import { Partner, PartnerHead, PartnerList } from './holding-partners.styled';
import { useCharacterLabels } from './use-character-labels';
import { parsePlay } from './use-character-play';

type HoldingPartnersProps = {
  characterId: string;
  campaignId: string;
  values: CharacterPlay;
  pack: PluginPack;
  holding: Holding;
  level: SheetSectionLevel;
};

export function HoldingPartners({ characterId, campaignId, values, pack, holding, level }: HoldingPartnersProps) {
  const { t } = useLingui();
  const headingId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const { characterName } = useCharacterLabels();
  const openInPanel = useOpenInPanel();
  const find = useFindEntry(pack);
  const texts = useHoldingTexts(holding, find);
  const play = useSheetPlay();
  const { campaign } = useRevisitedQuery<holdingPartnersQuery>(
    graphql`
      query holdingPartnersQuery($campaignId: ID!) {
        campaign(id: $campaignId) {
          id
          characters {
            id
            name
            status
            play
          }
        }
      }
    `,
    { campaignId },
  );
  const self = { id: characterId, play: values };
  const others = (campaign?.characters ?? [])
    .filter(({ id, status }) => id !== characterId && !isFormerCharacter(status))
    .map(({ id, name, play: saved }) => {
      const other = { id, play: parsePlay(saved) };
      return { ...other, name: characterName(name), link: linkBetween(self, other) };
    });
  const linked = others.filter(({ link }) => link !== HoldingLink.None);
  const free = others.filter(({ link, play: theirs }) => link === HoldingLink.None && hasHolding(theirs));
  const shown = play ? linked : linked.filter(({ link }) => link === HoldingLink.Connected);
  useLoadRuleEntries(shown.flatMap(({ play: theirs }) => entriesOfHolding(theirs)));

  if (shown.length === 0 && (!play || free.length === 0)) {
    return null;
  }
  const connect = (id: string, name: string) =>
    void play?.changeWithUndo({ title: t`Asked ${name} to connect`, patch: changePartner(id, true) });
  const accept = (id: string, name: string) =>
    void play?.changeWithUndo({ title: t`Connected with ${name}`, patch: changePartner(id, true) });
  const disconnect = (id: string, name: string) => {
    rootRef.current?.focus();
    void play?.changeWithUndo({ title: t`No longer connected with ${name}`, patch: changePartner(id, false) });
  };

  return (
    <SectionRoot ref={rootRef} tabIndex={-1} aria-labelledby={headingId}>
      <HeaderLineHeading level={level} size={HeadingSize.Small} id={headingId}>
        {t`Connected: ${texts.text(holding.plural)}`}
      </HeaderLineHeading>
      {shown.length > 0 && (
        <PartnerList>
          {shown.map(({ id, name, link, play: theirs }) => (
            <Partner key={id}>
              <PartnerHead>
                <span>
                  <TextLink to={characterPath(campaignId, id)} onClick={openInPanel({ kind: LinkKind.Character, id })}>
                    {name}
                  </TextLink>{' '}
                  {link !== HoldingLink.Connected && (
                    <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted}>
                      {link === HoldingLink.Asks ? t`wants to connect` : t`has not answered yet`}
                    </Text>
                  )}
                </span>
                {play && (
                  <Button
                    variant={link === HoldingLink.Asks ? ButtonVariant.Secondary : ButtonVariant.Ghost}
                    size={ControlSize.Small}
                    disabled={play.isFrozen}
                    iconStart={link === HoldingLink.Asks ? <Link2 aria-hidden /> : <Unlink aria-hidden />}
                    aria-label={
                      link === HoldingLink.Asks
                        ? t`Connect with ${name}`
                        : link === HoldingLink.Asked
                          ? t`Withdraw the request to ${name}`
                          : t`Disconnect from ${name}`
                    }
                    onClick={() => (link === HoldingLink.Asks ? accept(id, name) : disconnect(id, name))}
                  >
                    {link === HoldingLink.Asks ? t`Connect` : link === HoldingLink.Asked ? t`Withdraw` : t`Disconnect`}
                  </Button>
                )}
              </PartnerHead>
              {link === HoldingLink.Connected && (
                <FacilityLines label={t`Facilities of ${name}`} play={theirs} texts={texts} />
              )}
            </Partner>
          ))}
        </PartnerList>
      )}
      {play && free.length > 0 && (
        <ButtonRow>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button iconStart={<Link2 aria-hidden />} disabled={play.isFrozen}>
                {t`Connect with a character`}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              onCloseAutoFocus={(event) => {
                if (free.length === 0) {
                  event.preventDefault();
                  rootRef.current?.focus();
                }
              }}
            >
              {free.map(({ id, name }) => (
                <DropdownMenuItem key={id} onSelect={() => connect(id, name)}>
                  {name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonRow>
      )}
    </SectionRoot>
  );
}
