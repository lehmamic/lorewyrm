import { useLingui } from '@lingui/react/macro';
import { CornerDownRight, MapPin, Route, StickyNote, X } from 'lucide-react';

import { ControlSize, Heading, HeadingSize, IconButton } from '@lorewyrm/design-system';

import type { SceneLink } from '../articles/scene-transitions';
import { EntryRefLink } from '../links/entry-ref-link';
import { LinkKind } from '../links/link-kind';
import {
  ColumnHint,
  IncomingItem,
  IncomingMark,
  IncomingName,
  PathItem,
  PathList,
  PathText,
  PlainList,
  SceneBlock,
  SceneColumn,
} from './scene-tab.styled';
import { lastSceneStep, type PathStep, type SceneRef, scenesBefore, withStart } from './session-path';

type WhereFromProps = {
  scenes: readonly SceneRef[];
  links: readonly SceneLink[];
  path: readonly PathStep[];
  start: SceneRef | null;
  current: SceneRef | null;
  previous: SceneRef | null;
  onRemoveNote: (index: number) => void;
};

function SceneName({ scene: { id, name } }: { scene: SceneRef }) {
  return (
    <EntryRefLink reference={{ kind: LinkKind.Article, id }} isQuiet>
      {name}
    </EntryRefLink>
  );
}

export function WhereFrom({ scenes, links, path, start, current, previous, onRemoveNote }: WhereFromProps) {
  const { t } = useLingui();
  const incoming = current ? scenesBefore(scenes, links, current.id, previous?.id ?? null) : [];
  const hasJumped = previous !== null && !incoming.some(({ isTaken }) => isTaken);
  const steps = withStart(path, start);
  const offset = steps.length - path.length;
  const currentIndex = lastSceneStep(steps)?.index;

  return (
    <SceneColumn aria-labelledby="run-from-heading">
      <Heading level={2} size={HeadingSize.Small} id="run-from-heading">
        {t`Where from`}
      </Heading>
      {incoming.length > 0 || hasJumped ? (
        <PlainList aria-label={t`Scenes that lead here`}>
          {hasJumped && (
            <IncomingItem $isTaken>
              <IncomingMark>
                <Route aria-hidden />
                {t`Jumped here`}
              </IncomingMark>
              <IncomingName>
                <SceneName scene={previous} />
              </IncomingName>
            </IncomingItem>
          )}
          {incoming.map(({ id, name, condition, isTaken }) => (
            <IncomingItem key={id} $isTaken={isTaken}>
              <IncomingMark>
                {isTaken && <CornerDownRight aria-hidden />}
                {isTaken ? t`Came from here` : t`Not taken`}
              </IncomingMark>
              <IncomingName>
                <SceneName scene={{ id, name }} />
              </IncomingName>
              {condition}
            </IncomingItem>
          ))}
        </PlainList>
      ) : (
        <ColumnHint>{t`No scene leads here. A session can start with it.`}</ColumnHint>
      )}
      {steps.length > 0 && (
        <SceneBlock aria-labelledby="run-path-heading">
          <Heading level={3} size={HeadingSize.Small} id="run-path-heading">
            {t`Path so far`}
          </Heading>
          <PathList aria-labelledby="run-path-heading">
            {steps.map(({ id, scene, note }, index) => (
              <PathItem
                key={id ?? `new-${index}`}
                $isCurrent={index === currentIndex}
                aria-current={index === currentIndex ? 'step' : undefined}
              >
                {scene ? <MapPin aria-hidden /> : <StickyNote aria-hidden />}
                <PathText>
                  {scene ? scene.isAvailable ? <SceneName scene={scene} /> : t`${scene.name} (deleted)` : note}
                </PathText>
                {!scene && (
                  <IconButton
                    label={t`Remove the note “${note ?? ''}”`}
                    icon={<X aria-hidden />}
                    size={ControlSize.Small}
                    onClick={() => onRemoveNote(index - offset)}
                  />
                )}
              </PathItem>
            ))}
          </PathList>
        </SceneBlock>
      )}
    </SceneColumn>
  );
}
