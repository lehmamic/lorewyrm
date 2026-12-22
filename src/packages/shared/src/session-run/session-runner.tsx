import { useLingui } from '@lingui/react/macro';
import { MapPinned, Swords } from 'lucide-react';
import { useCallback } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link, useSearchParams } from 'react-router';

import {
  ContentArea,
  Heading,
  HeadingSize,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@dm-tool/design-system';

import { useMutationQueue } from '../relay/use-mutation-queue';
import { campaignSessionsPath, RunTab } from '../routing/app-path';
import type { sessionRunner_campaign$key } from './__generated__/sessionRunner_campaign.graphql';
import type { sessionRunner_session$key } from './__generated__/sessionRunner_session.graphql';
import { CharacterQueueProvider } from './character-queue';
import { InitiativeTab } from './initiative-tab';
import { SceneTab } from './scene-tab';
import { currentScene } from './session-path';
import { RunnerControls, RunnerHeader, RunnerTitle } from './session-runner.styled';
import { useNotesVisibility } from './use-notes-visibility';
import { useRunTabCommands } from './use-run-tab-commands';
import { useSessionFights } from './use-session-fights';
import { useSessionNotes } from './use-session-notes';
import { useSessionPath } from './use-session-path';

const tabParameter = 'tab';
const encounterParameter = 'encounter';

type SessionRunnerProps = {
  campaign: sessionRunner_campaign$key;
  session: sessionRunner_session$key;
};

export function SessionRunner({ campaign: campaignRef, session: sessionRef }: SessionRunnerProps) {
  const { t } = useLingui();
  const [parameters, setParameters] = useSearchParams();
  const [areNotesVisible, setAreNotesVisible] = useNotesVisibility();
  const campaign = useFragment(
    graphql`
      fragment sessionRunner_campaign on Campaign {
        id
        ...sceneTab_campaign
        ...initiativeTab_campaign
      }
    `,
    campaignRef,
  );
  const session = useFragment(
    graphql`
      fragment sessionRunner_session on Session {
        id
        title
        ...useSessionPath_session
        ...useSessionNotes_session
        ...useSessionFights_session
        ...sceneTab_session
        ...initiativeTab_session
      }
    `,
    sessionRef,
  );
  const path = useSessionPath(session);
  const notes = useSessionNotes(session);
  const fights = useSessionFights(session);
  const characterQueue = useMutationQueue();
  const tab = parameters.get(tabParameter) === RunTab.Initiative ? RunTab.Initiative : RunTab.Scene;
  const { title } = session;

  const { flush } = notes;
  const show = useCallback(
    (next: RunTab, encounterId: string | null = parameters.get(encounterParameter)) => {
      flush();
      setParameters(
        { [tabParameter]: next, ...(encounterId ? { [encounterParameter]: encounterId } : {}) },
        { replace: true },
      );
    },
    [flush, parameters, setParameters],
  );
  useRunTabCommands(show);

  return (
    <Tabs value={tab} onValueChange={(next) => show(next as RunTab)}>
      <ContentArea>
        <RunnerHeader>
          <RunnerTitle>
            <Link to={campaignSessionsPath(campaign.id, session.id)}>{t`Back to the session`}</Link>
            <Heading level={1} size={HeadingSize.Large}>
              {title}
            </Heading>
          </RunnerTitle>
          <RunnerControls>
            {tab === RunTab.Scene && (
              <Switch label={t`Live notes`} checked={areNotesVisible} onCheckedChange={setAreNotesVisible} />
            )}
            <TabsList aria-label={t`Run the session`}>
              <TabsTrigger value={RunTab.Scene} icon={<MapPinned aria-hidden />}>
                {t`Scene`}
              </TabsTrigger>
              <TabsTrigger value={RunTab.Initiative} icon={<Swords aria-hidden />}>
                {t`Initiative`}
              </TabsTrigger>
            </TabsList>
          </RunnerControls>
        </RunnerHeader>
        <TabsContent value={RunTab.Scene}>
          <SceneTab
            campaign={campaign}
            session={session}
            path={path}
            notes={areNotesVisible ? notes : null}
            onRunEncounter={(encounterId) => show(RunTab.Initiative, encounterId)}
          />
        </TabsContent>
        <TabsContent value={RunTab.Initiative}>
          <CharacterQueueProvider value={characterQueue}>
            <InitiativeTab
              campaign={campaign}
              session={session}
              fights={fights}
              sceneId={currentScene(path.path, path.start)?.id ?? null}
              encounterId={parameters.get(encounterParameter)}
              onPickEncounter={(encounterId) => show(RunTab.Initiative, encounterId)}
            />
          </CharacterQueueProvider>
        </TabsContent>
      </ContentArea>
    </Tabs>
  );
}
