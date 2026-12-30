import { useLingui } from '@lingui/react/macro';
import { MapPinned } from 'lucide-react';
import { type ReactNode, useCallback, useMemo, useRef } from 'react';
import { graphql, useFragment } from 'react-relay';

import { EmptyState, Heading, HeadingSize } from '@lorewyrm/design-system';

import { ArticleCategory } from '../articles/article-category';
import { transitionsOf } from '../articles/scene-transitions';
import { useUndoToast } from '../feedback/use-undo-toast';
import { EntryRefLink } from '../links/entry-ref-link';
import { LinkKind } from '../links/link-kind';
import { useIsMainAreaNarrow } from '../main-area/use-is-main-area-narrow';
import { PlayedMark } from '../played/played-mark';
import type { sceneTab_campaign$key } from './__generated__/sceneTab_campaign.graphql';
import type { sceneTab_session$key } from './__generated__/sceneTab_session.graphql';
import { earlierSessions } from './earlier-sessions';
import { LiveNotes } from './live-notes';
import { PlayedIn } from './played-in';
import { SceneCharacters } from './scene-characters';
import { SceneEncounters } from './scene-encounters';
import { SceneNow } from './scene-now';
import { SceneNpcBlock } from './scene-npc-block';
import { npcMentionsOf } from './scene-npcs';
import {
  AheadArea,
  CastArea,
  ColumnHint,
  FromArea,
  NotesArea,
  NowArea,
  SceneColumn,
  SceneColumns,
  SceneTitle,
} from './scene-tab.styled';
import {
  addNote,
  canStepBack,
  currentScene,
  insertStep,
  lastSceneStep,
  previousScene,
  removeStep,
  type SceneRef,
  visit,
  visitedSceneIds,
} from './session-path';
import { useSceneKeys } from './use-scene-keys';
import type { SessionNotes } from './use-session-notes';
import { useSessionNpcs } from './use-session-npcs';
import type { SessionPath } from './use-session-path';
import { WhereFrom } from './where-from';
import { WhereTo } from './where-to';

type Area = 'cast' | 'from' | 'now' | 'ahead' | 'notes';

// The DOM order is the visible order: beside the scene from laptop width, below it otherwise.
const wideOrder: readonly Area[] = ['cast', 'from', 'now', 'ahead', 'notes'];
const narrowOrder: readonly Area[] = ['now', 'cast', 'ahead', 'from', 'notes'];

type SceneTabProps = {
  campaign: sceneTab_campaign$key;
  session: sceneTab_session$key;
  path: SessionPath;
  notes: SessionNotes | null;
  onRunEncounter: (encounterId: string) => void;
};

export function SceneTab({
  campaign: campaignRef,
  session: sessionRef,
  path: { start, path, change },
  notes,
  onRunEncounter,
}: SceneTabProps) {
  const { t } = useLingui();
  const showUndo = useUndoToast();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { ref: columnsRef, isNarrow } = useIsMainAreaNarrow<HTMLDivElement>();
  const campaign = useFragment(
    graphql`
      fragment sceneTab_campaign on Campaign {
        id
        articles {
          articleId
          name
          searchTexts
          category
          isPlayed
        }
        sessions {
          id
          title
          status
          date
          plan {
            startScene {
              articleId
            }
          }
          run {
            path {
              sceneId
            }
          }
        }
        sceneTransitions {
          sourceId
          targetId
          condition
        }
        ...useNpcChoices_campaign
        ...useCompanionIds_campaign
        ...sceneCharacters_campaign
        encounters {
          id
          scenes {
            articleId
            name
          }
          session {
            sessionId
          }
          combatants {
            name
            npcId
          }
          ...sceneEncounters_encounter
        }
      }
    `,
    campaignRef,
  );
  const session = useFragment(
    graphql`
      fragment sceneTab_session on Session {
        id
        ...useSessionNpcs_session
        ...useSessionPresence_session
        plan {
          expectedScenes {
            articleId
          }
        }
      }
    `,
    sessionRef,
  );
  const { articles, sceneTransitions, encounters, sessions } = campaign;
  const history = useMemo(() => earlierSessions(sessions, session.id), [sessions, session.id]);
  const played = useMemo(
    () => new Set(articles.filter(({ isPlayed }) => isPlayed).map(({ articleId }) => articleId)),
    [articles],
  );
  const sessionNpcs = useSessionNpcs(session);
  const scenes = useMemo(
    () =>
      articles
        .filter(({ category }) => category === ArticleCategory.Scene)
        .map(({ articleId, name, searchTexts }): SceneRef => ({ id: articleId, name, searchTexts })),
    [articles],
  );
  const links = useMemo(
    () => sceneTransitions.map((link) => ({ ...link, condition: link.condition ?? null })),
    [sceneTransitions],
  );
  const scene = currentScene(path, start);
  const sceneId = scene?.id ?? null;
  const sceneHistory = sceneId === null ? undefined : history.get(sceneId);
  const playedTextOf = (id: string) => {
    const titles = history
      .get(id)
      ?.map(({ title }) => title)
      .join(', ');

    return titles ? t`Played in ${titles}` : played.has(id) ? t`Played` : undefined;
  };
  const visited = visitedSceneIds(path, start);
  const transitions = useMemo(
    () =>
      sceneId === null
        ? []
        : transitionsOf(links, sceneId).flatMap(({ targetId, condition }) => {
            const target = scenes.find(({ id }) => id === targetId);
            return target ? [{ scene: target, condition }] : [];
          }),
    [links, sceneId, scenes],
  );

  const goTo = useCallback(
    (target: SceneRef) => {
      change((current) => visit(current, start, target));
      headingRef.current?.focus();
    },
    [change, start],
  );
  const isStepBackPossible = canStepBack(path);
  const stepBack = useCallback(() => {
    const last = lastSceneStep(path);

    if (last && isStepBackPossible) {
      const { name } = last.step.scene;
      change((current) => removeStep(current, last.index));
      headingRef.current?.focus();
      showUndo({
        title: t`Left ${name}`,
        onUndo: () => change((current) => insertStep(current, last.index, last.step)),
      });
    }
  }, [change, isStepBackPossible, path, showUndo, t]);

  useSceneKeys({
    onTransition: useCallback(
      (index: number) => {
        const transition = transitions[index];
        if (transition) {
          goTo(transition.scene);
        }
      },
      [goTo, transitions],
    ),
    onStepBack: stepBack,
  });

  const removeNote = (index: number) => {
    const step = path[index]!;
    change((current) => removeStep(current, index));
    showUndo({
      title: t`Removed the note`,
      onUndo: () => change((current) => insertStep(current, index, step)),
    });
  };
  const isOf = ({ scenes: places }: (typeof encounters)[number]) =>
    places.some(({ articleId }) => articleId === sceneId);

  const sceneEncounters = encounters.filter(isOf);
  const areas: Record<Area, ReactNode> = {
    cast: (
      <CastArea key="cast">
        {scene?.isAvailable && (
          <SceneNpcBlock
            sceneId={scene.id}
            combatants={npcMentionsOf(sceneEncounters)}
            campaign={campaign}
            session={sessionNpcs}
          />
        )}
        <SceneCharacters campaign={campaign} session={session} />
      </CastArea>
    ),
    from: (
      <FromArea key="from">
        <WhereFrom
          scenes={scenes}
          links={links}
          path={path}
          start={start}
          current={scene}
          previous={previousScene(path, start)}
          onRemoveNote={removeNote}
        />
      </FromArea>
    ),
    now: (
      <NowArea key="now">
        <SceneColumn aria-labelledby="run-now-heading">
          <SceneTitle>
            <ColumnHint>{t`Now`}</ColumnHint>
            <Heading ref={headingRef} level={2} size={HeadingSize.ExtraLarge} id="run-now-heading" tabIndex={-1}>
              {scene ? (
                <EntryRefLink reference={{ kind: LinkKind.Article, id: scene.id }} isQuiet>
                  {scene.name}
                </EntryRefLink>
              ) : (
                t`No scene yet`
              )}
            </Heading>
            {sceneHistory ? (
              <PlayedIn campaignId={campaign.id} sessions={sceneHistory} />
            ) : (
              sceneId !== null && played.has(sceneId) && <PlayedMark />
            )}
          </SceneTitle>
          {!scene && (
            <EmptyState
              icon={<MapPinned />}
              title={t`Where does the session start?`}
              description={
                scenes.length > 0
                  ? t`Pick a scene under “Other scene”. You can also plan the start scene in the session.`
                  : t`This campaign has no scenes yet. Write them in the articles or in the plan.`
              }
            />
          )}
          {scene && <SceneNow sceneId={scene.isAvailable ? scene.id : null} isDeleted={!scene.isAvailable} />}
        </SceneColumn>
      </NowArea>
    ),
    ahead: (
      <AheadArea key="ahead">
        <SceneEncounters
          sceneEncounters={sceneEncounters}
          sessionEncounters={encounters.filter(
            (encounter) => !isOf(encounter) && encounter.session?.sessionId === session.id,
          )}
          onRunEncounter={onRunEncounter}
        />
        <WhereTo
          scenes={scenes.filter(({ id }) => id !== sceneId)}
          expectedIds={session.plan?.expectedScenes.map(({ articleId }) => articleId) ?? []}
          transitions={transitions}
          visited={visited}
          playedTextOf={playedTextOf}
          hasScene={scene !== null}
          canStepBack={isStepBackPossible}
          onGoTo={goTo}
          onStepBack={stepBack}
          onAddNote={(note) => change((current) => addNote(current, note))}
        />
      </AheadArea>
    ),
    notes: <NotesArea key="notes">{notes && <LiveNotes notes={notes} />}</NotesArea>,
  };

  return (
    <SceneColumns ref={columnsRef} $hasNotes={notes !== null}>
      {(isNarrow ? narrowOrder : wideOrder).map((name) => areas[name])}
    </SceneColumns>
  );
}
