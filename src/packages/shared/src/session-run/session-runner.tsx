import { useLingui } from '@lingui/react/macro';
import { MapPinned, Swords, UserRound, Users } from 'lucide-react';
import { type ReactNode, useCallback, useEffect } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { ContentArea, Heading, HeadingSize, Tabs, TabsContent, TabsList, TabsTrigger } from '@lorewyrm/design-system';

import { KeptView } from '../kept-view/kept-view';
import { useMutationQueue } from '../relay/use-mutation-queue';
import { RollTableButton } from '../roll-tables/roll-table-button';
import { campaignSessionsPath, RunTab } from '../routing/app-path';
import { choiceParameter, optionalParameter, UrlHistory, type UrlSchema, useUrlState } from '../routing/url-state';
import { SideToolId } from '../side-tools/side-tool-id';
import { useOfferSideTool } from '../side-tools/side-tools-context';
import type { sessionRunner_campaign$key } from './__generated__/sessionRunner_campaign.graphql';
import type { sessionRunner_session$key } from './__generated__/sessionRunner_session.graphql';
import { CharacterQueueProvider } from './character-queue';
import { CharactersTab } from './characters-tab';
import { InitiativeTab } from './initiative-tab';
import { NpcsTab } from './npcs-tab';
import { SceneTab } from './scene-tab';
import { useSessionNotesActions } from './session-notes-context';
import { currentScene } from './session-path';
import { RunnerControls, RunnerHeader, RunnerTitle } from './session-runner.styled';
import { useRunTabCommands } from './use-run-tab-commands';
import { useSessionFights } from './use-session-fights';
import { useSessionPath } from './use-session-path';

const LootView = { Hidden: 'hidden' as LootView, Shown: 'shown' as LootView };
type LootView = 'hidden' | 'shown';

const runSchema: UrlSchema<{ tab: RunTab; encounter: string | null; loot: LootView }> = {
  tab: choiceParameter('tab', Object.values(RunTab), RunTab.Scene),
  encounter: optionalParameter('encounter'),
  loot: choiceParameter('loot', Object.values(LootView), LootView.Hidden),
};

function RunTabContent({ tab, shown, children }: { tab: RunTab; shown: RunTab; children: ReactNode }) {
  return (
    <KeptView isShown={tab === shown}>
      <TabsContent value={tab} forceMount>
        {children}
      </TabsContent>
    </KeptView>
  );
}

type SessionRunnerProps = {
  campaign: sessionRunner_campaign$key;
  session: sessionRunner_session$key;
};

export function SessionRunner({ campaign: campaignRef, session: sessionRef }: SessionRunnerProps) {
  const { t } = useLingui();
  const [{ tab, encounter, loot }, change] = useUrlState(runSchema);
  const campaign = useFragment(
    graphql`
      fragment sessionRunner_campaign on Campaign {
        id
        ruleSystem {
          id
        }
        encounters {
          id
          scenes {
            articleId
          }
        }
        ...sceneTab_campaign
        ...initiativeTab_campaign
        ...npcsTab_campaign
        ...charactersTab_campaign
      }
    `,
    campaignRef,
  );
  const session = useFragment(
    graphql`
      fragment sessionRunner_session on Session {
        id
        title
        run {
          fights {
            encounterId
            endedAt
          }
        }
        ...useSessionPath_session
        ...liveNotes_session
        ...useSessionFights_session
        ...sceneTab_session
        ...initiativeTab_session
        ...npcsTab_session
        ...charactersTab_session
      }
    `,
    sessionRef,
  );
  const path = useSessionPath(session);
  const fights = useSessionFights(session);
  const characterQueue = useMutationQueue();
  const { title } = session;
  const scene = currentScene(path.path, path.start);
  const ofScene = campaign.encounters.filter(({ scenes }) => scenes.some(({ articleId }) => articleId === scene?.id));
  const running = session.run?.fights.filter(({ endedAt }) => !endedAt) ?? [];
  const preferredEncounterIds = [...running.map(({ encounterId }) => encounterId), ...ofScene.map(({ id }) => id)];

  const { lead, flush } = useSessionNotesActions();
  useOfferSideTool(SideToolId.Notes);
  useEffect(() => lead({ id: session.id, session }), [lead, session]);
  // Also on the way in: notes that failed to save after the page was left are sent again
  useEffect(() => {
    flush();
    return flush;
  }, [flush]);
  const show = useCallback(
    (next: RunTab, encounterId?: string) => {
      flush();
      change(encounterId ? { tab: next, encounter: encounterId } : { tab: next });
    },
    [change, flush],
  );
  useRunTabCommands(show);

  return (
    <Tabs activationMode="manual" value={tab} onValueChange={(next) => show(next as RunTab)}>
      <ContentArea>
        <CharacterQueueProvider value={characterQueue}>
          <RunnerHeader>
            <RunnerTitle>
              <Link to={campaignSessionsPath(campaign.id, session.id)}>{t`Back to the session`}</Link>
              <Heading level={1} size={HeadingSize.Large}>
                {title}
              </Heading>
            </RunnerTitle>
            <RunnerControls>
              <RollTableButton
                commandId="session.rollTable"
                campaignId={campaign.id}
                systemId={campaign.ruleSystem.id}
                targets={{ kind: 'campaign', preferredEncounterIds }}
              />
              <TabsList aria-label={t`Run the session`}>
                <TabsTrigger value={RunTab.Scene} icon={<MapPinned aria-hidden />}>
                  {t`Scene`}
                </TabsTrigger>
                <TabsTrigger value={RunTab.Initiative} icon={<Swords aria-hidden />}>
                  {t`Encounter`}
                </TabsTrigger>
                <TabsTrigger value={RunTab.Npcs} icon={<Users aria-hidden />}>
                  {t`NPCs`}
                </TabsTrigger>
                <TabsTrigger value={RunTab.Characters} icon={<UserRound aria-hidden />}>
                  {t`Characters`}
                </TabsTrigger>
              </TabsList>
            </RunnerControls>
          </RunnerHeader>
          <RunTabContent tab={RunTab.Scene} shown={tab}>
            <SceneTab
              campaign={campaign}
              session={session}
              path={path}
              onRunEncounter={(encounterId) => show(RunTab.Initiative, encounterId)}
            />
          </RunTabContent>
          <RunTabContent tab={RunTab.Initiative} shown={tab}>
            <InitiativeTab
              campaign={campaign}
              session={session}
              fights={fights}
              sceneId={scene?.id ?? null}
              encounterId={encounter}
              onPickEncounter={(encounterId) => show(RunTab.Initiative, encounterId)}
              isLootShown={loot === LootView.Shown}
              onShowLoot={(isShown) =>
                change({ loot: isShown ? LootView.Shown : LootView.Hidden }, { history: UrlHistory.Replace })
              }
            />
          </RunTabContent>
          <RunTabContent tab={RunTab.Npcs} shown={tab}>
            <NpcsTab campaign={campaign} session={session} scene={scene} onShowScene={() => show(RunTab.Scene)} />
          </RunTabContent>
          <RunTabContent tab={RunTab.Characters} shown={tab}>
            <CharactersTab campaign={campaign} session={session} />
          </RunTabContent>
        </CharacterQueueProvider>
      </ContentArea>
    </Tabs>
  );
}
