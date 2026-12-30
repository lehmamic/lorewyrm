import { useLingui } from '@lingui/react/macro';
import { useId, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { AppCommandsProvider } from '../app-commands/app-commands-context';
import { CharacterStatus } from '../characters/character-status';
import { LinkScopeKind } from '../links/can-link';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { CharacterVitals } from '../session-run/character-vitals';
import { StatblockSourceKind } from '../statblocks/statblock-source';
import type { npcPeekSheet_article$key } from './__generated__/npcPeekSheet_article.graphql';
import { NpcPeekSecrets, NpcPeekVitals, NpcSecretsHeader } from './npc.styled';
import { NpcBoundary } from './npc-boundary';
import { statblockChoiceOf } from './npc-draft';
import { NpcGameMasterBadge } from './npc-game-master-badge';
import { CampaignFightRules, NpcSheetBody } from './npc-sheet';
import { NpcStatblockSection } from './npc-statblock-section';
import { sheetVitalsOf, vitalsOf } from './npc-vitals-values';

export function NpcPeekSheet({ article: key, campaignId }: { article: npcPeekSheet_article$key; campaignId: string }) {
  const { t } = useLingui();
  const headingId = useId();
  const { id, name, viewerCanEdit, npc } = useFragment(
    graphql`
      fragment npcPeekSheet_article on Article {
        id
        name
        viewerCanEdit
        npc {
          vitals {
            maximumHitPoints
            damage
            temporaryHitPoints
            conditions {
              entryId
              level
            }
          }
          statblock {
            choices {
              choice
              options
            }
            entryId
            statblockId
            characterId
            character {
              id
              name
              status
            }
          }
        }
      }
    `,
    key,
  );
  const statblock = useMemo(() => (npc ? statblockChoiceOf(npc) : null), [npc]);
  const vitals = useMemo(() => (npc?.vitals ? vitalsOf(npc.vitals) : null), [npc?.vitals]);
  const sheetVitals = sheetVitalsOf(viewerCanEdit, vitals, statblock);
  const picks = npc?.statblock?.choices ?? [];
  const character = npc?.statblock?.character;
  const playedCharacterId =
    viewerCanEdit && character && (character.status as CharacterStatus) !== CharacterStatus.Draft ? character.id : null;

  if (!statblock && !sheetVitals) {
    return null;
  }

  return (
    <LinkScope scope={LinkScopeKind.Campaign} self={{ kind: LinkKind.Article, id }}>
      {/* The page of the same NPC may register the same commands */}
      <AppCommandsProvider>
        <NpcPeekSecrets aria-labelledby={headingId}>
          <NpcSecretsHeader>
            <Heading level={3} size={HeadingSize.Medium} id={headingId}>
              {statblock ? t`Stat block` : t`Character sheet`}
            </Heading>
            <NpcGameMasterBadge />
          </NpcSecretsHeader>
          {sheetVitals && (
            <NpcPeekVitals>
              <NpcBoundary>
                <NpcSheetBody
                  campaignId={campaignId}
                  articleId={id}
                  name={name}
                  role={null}
                  vitals={sheetVitals}
                  choice={statblock}
                  picks={picks}
                  isCompact
                />
              </NpcBoundary>
            </NpcPeekVitals>
          )}
          {statblock?.kind === StatblockSourceKind.Character && playedCharacterId && (
            <NpcPeekVitals>
              <NpcBoundary key={playedCharacterId}>
                <CampaignFightRules campaignId={campaignId}>
                  {(_, rules) => (
                    <CharacterVitals characterId={playedCharacterId} name={name} round={0} rules={rules} />
                  )}
                </CampaignFightRules>
              </NpcBoundary>
            </NpcPeekVitals>
          )}
          {statblock && (
            <NpcBoundary key={statblock.id}>
              <NpcStatblockSection
                campaignId={campaignId}
                articleId={id}
                choice={statblock}
                picks={picks}
                sectionLevel={4}
              />
            </NpcBoundary>
          )}
        </NpcPeekSecrets>
      </AppCommandsProvider>
    </LinkScope>
  );
}
