import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';

import { Button, ControlSize, IconButton, Input, Text, TextColor, TextSize } from '@lorewyrm/design-system';
import { FlowGraph, FlowGraphNodeTone } from '@lorewyrm/design-system/flow-graph';

import { useUndoToast } from '../feedback/use-undo-toast';
import { optionalParameter, UrlHistory, type UrlSchema, useUrlState } from '../routing/url-state';
import type { ArticleListItem } from './article-list-item';
import { GraphFooter, GraphRoot, TransitionName, TransitionPanel } from './scene-graph.styled';
import {
  conditionMaxLength,
  linkedScenes,
  linksOfScenes,
  plotOfScene,
  type SceneLink,
  transitionsOf,
} from './scene-transitions';
import type { ChangeTransitions, RestoreTransition } from './use-scene-links';

export type SceneGraphProps = {
  plotName: string;
  scenes: readonly ArticleListItem[];
  articles: readonly ArticleListItem[];
  sceneLinks: readonly SceneLink[];
  canEdit: boolean;
  onOpen: (id: string) => void;
  onChangeTransitions: ChangeTransitions;
  onRestoreTransition: RestoreTransition;
};

const transitionSchema: UrlSchema<{ transition: string | null }> = { transition: optionalParameter('transition') };

const linkId = ({ sourceId, targetId }: Pick<SceneLink, 'sourceId' | 'targetId'>) => `${sourceId}>${targetId}`;

function ConditionEditor({
  link,
  sourceName,
  targetName,
  onSave,
  onRemove,
  onClose,
}: {
  link: SceneLink;
  sourceName: string;
  targetName: string;
  onSave: (condition: string | null) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { t } = useLingui();
  const saved = link.condition ?? '';
  const [condition, setCondition] = useState(saved);
  const isClosing = useRef(false);
  const save = () => {
    if (!isClosing.current && condition.trim() !== saved) {
      onSave(condition.trim() || null);
    }
  };

  return (
    <TransitionPanel role="group" aria-label={t`Edit transition`}>
      <TransitionName>
        {sourceName} → {targetName}
      </TransitionName>
      <Input
        autoFocus
        aria-label={t`Condition`}
        placeholder={t`When? e.g. if they follow the messenger`}
        value={condition}
        maxLength={conditionMaxLength}
        onChange={(event) => setCondition(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            save();
            isClosing.current = true;
            onClose();
          } else if (event.key === 'Escape') {
            event.stopPropagation();
            isClosing.current = true;
            onClose();
          }
        }}
      />
      <IconButton label={t`Remove transition`} icon={<Trash2 aria-hidden />} onClick={onRemove} />
      <Button size={ControlSize.Small} onClick={onClose}>
        {t`Done`}
      </Button>
    </TransitionPanel>
  );
}

export function SceneGraph({
  plotName,
  scenes,
  articles,
  sceneLinks,
  canEdit,
  onOpen,
  onChangeTransitions,
  onRestoreTransition,
}: SceneGraphProps) {
  const { t } = useLingui();
  const showUndo = useUndoToast();
  const [{ transition }, change] = useUrlState(transitionSchema);
  const trigger = useRef<Element | null>(null);

  const { nodes, links, names } = useMemo(() => {
    const describe = (isPlayed: boolean | null, ...parts: string[]) =>
      [...parts, ...(isPlayed ? [t`Played`] : [])].join(' · ') || undefined;
    const ids = new Set(scenes.map((scene) => scene.id));
    const external = linkedScenes(articles, sceneLinks, ids);
    const names = new Map([...scenes, ...external].map((scene) => [scene.id, scene.name]));

    return {
      names,
      links: linksOfScenes(sceneLinks, ids).filter((link) => names.has(link.sourceId) && names.has(link.targetId)),
      nodes: [
        ...scenes.map((scene) => ({ id: scene.id, label: scene.name, description: describe(scene.isPlayed) })),
        ...external.map((scene) => {
          const plot = plotOfScene(articles, scene.id)?.name;
          return {
            id: scene.id,
            label: scene.name,
            description: describe(scene.isPlayed, plot ? t`Other plot: ${plot}` : t`Free scene`),
            tone: FlowGraphNodeTone.External,
          };
        }),
      ],
    };
  }, [articles, sceneLinks, scenes, t]);

  const edges = useMemo(
    () =>
      links.map((link) => {
        const source = names.get(link.sourceId)!;
        const target = names.get(link.targetId)!;
        const condition = link.condition;
        return {
          id: linkId(link),
          source: link.sourceId,
          target: link.targetId,
          label: condition ?? undefined,
          ariaLabel: condition ? t`${source} leads to ${target}: ${condition}` : t`${source} leads to ${target}`,
        };
      }),
    [links, names, t],
  );

  const select = useCallback(
    (id: string | null) => {
      if (id !== null) {
        trigger.current = document.activeElement;
      }
      change({ transition: id });
    },
    [change],
  );

  const close = () => {
    change({ transition: null });
    if (trigger.current instanceof HTMLElement || trigger.current instanceof SVGElement) {
      trigger.current.focus();
    }
  };

  const connect = (sourceId: string, targetId: string) => {
    onChangeTransitions(sourceId, (current) => [...current, { targetId, condition: null }]);
    select(linkId({ sourceId, targetId }));
  };

  const remove = (link: SceneLink) => {
    const { sourceId, targetId } = link;
    const position = transitionsOf(sceneLinks, sourceId).findIndex((transition) => transition.targetId === targetId);
    let removed = { targetId, condition: link.condition };

    change({ transition: null }, { history: UrlHistory.Replace });
    onChangeTransitions(sourceId, (current) => {
      removed = { ...removed, ...current.find((transition) => transition.targetId === targetId) };
      return current.filter((transition) => transition.targetId !== targetId);
    });
    showUndo({
      title: t`Transition removed`,
      onUndo: () => onRestoreTransition(sourceId, removed, position),
    });
  };

  const selected = canEdit ? links.find((link) => linkId(link) === transition) : undefined;

  return (
    <GraphRoot>
      <FlowGraph
        label={t`Scene graph of ${plotName}`}
        nodes={nodes}
        edges={edges}
        onOpenNode={onOpen}
        selectedEdgeId={selected ? transition : null}
        onSelectEdge={canEdit ? select : undefined}
        onConnect={canEdit ? connect : undefined}
        texts={{
          zoomIn: t`Zoom in`,
          zoomOut: t`Zoom out`,
          fitView: t`Show the whole graph`,
          nodeHint: t`Press Enter to open the scene.`,
          edgeHint: t`Press Enter to edit the transition.`,
          connectFrom: t`Drag to the next scene`,
          connectTo: t`Drop here to lead to this scene`,
        }}
      />
      {canEdit && (
        <GraphFooter>
          {selected ? (
            <ConditionEditor
              key={linkId(selected)}
              link={selected}
              sourceName={names.get(selected.sourceId)!}
              targetName={names.get(selected.targetId)!}
              onSave={(condition) =>
                onChangeTransitions(selected.sourceId, (current) =>
                  current.map((transition) =>
                    transition.targetId === selected.targetId ? { ...transition, condition } : transition,
                  ),
                )
              }
              onRemove={() => remove(selected)}
              onClose={close}
            />
          ) : (
            <Text size={TextSize.Small} color={TextColor.Muted}>
              {t`Drag from the lower dot of a scene to the next one. Click an arrow to change its condition or to remove it.`}
            </Text>
          )}
        </GraphFooter>
      )}
    </GraphRoot>
  );
}
