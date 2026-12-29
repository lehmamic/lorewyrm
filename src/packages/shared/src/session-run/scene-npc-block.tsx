import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { Heading, HeadingSize, SegmentedControl, Text, TextColor } from '@lorewyrm/design-system';

import { ArticleMarkdown } from '../articles/article-markdown';
import { useChangeWithUndo } from '../feedback/use-change-with-undo';
import { useErrorToast } from '../feedback/use-error-toast';
import { EntryRefLink } from '../links/entry-ref-link';
import { useLinkIndex } from '../links/link-index-context';
import { LinkKind } from '../links/link-kind';
import { LinkedRow, LinkedSection } from '../lists/linked-list';
import { LinkedDetail, LinkedItems } from '../lists/linked-list.styled';
import { NpcPicker } from '../npcs/npc-picker';
import type { NpcChoice } from '../npcs/use-npc-choices';
import { useSetArticleNpcMutation } from '../npcs/use-set-article-npc-mutation';
import { type NpcMention, NpcSourceKind, type SceneNpc, sceneNpcs, type SceneNpcSources } from './scene-npcs';
import { NpcAddRow, NpcAddTarget } from './scene-tab.styled';
import type { useSessionNpcs } from './use-session-npcs';
import { useSetSessionNpcMutation } from './use-set-session-npc-mutation';

const AddMode = {
  Session: 'session' as AddMode,
  Scene: 'scene' as AddMode,
};
type AddMode = 'session' | 'scene';

export type SceneNpcBlockProps = {
  sceneId: string;
  text: string | null;
  content: string;
  language: string | null;
  combatants: readonly NpcMention[];
  assigned: SceneNpcSources['assigned'];
  choices: readonly NpcChoice[];
  companionIds: ReadonlySet<string>;
  session: ReturnType<typeof useSessionNpcs>;
};

export function SceneNpcBlock({
  sceneId,
  text,
  content,
  language,
  combatants,
  assigned,
  choices,
  companionIds,
  session: { sessionId, hasRun, npcs: added },
}: SceneNpcBlockProps) {
  const { t } = useLingui();
  const index = useLinkIndex();
  const showError = useErrorToast();
  const changeWithUndo = useChangeWithUndo();
  const { execute: setSessionNpc } = useSetSessionNpcMutation();
  const { execute: setSceneNpc } = useSetArticleNpcMutation();
  const [mode, setMode] = useState<AddMode>(AddMode.Session);
  const npcs = sceneNpcs({ sceneId, assigned, added, content, language, combatants, index, companionIds });
  const roles = new Map(choices.map(({ id, role }) => [id, role]));

  const setForSession = (npcId: string, isPresent: boolean, isFirstOfRun = false) =>
    setSessionNpc({ input: { id: sessionId, sceneId, npcId, isPresent }, isFirstOfRun });
  const setForScene = (npcId: string, isAssigned: boolean) =>
    setSceneNpc({ input: { id: sceneId, npcId, isAssigned } });

  const removalOf = (npc: SceneNpc) => {
    const { id, name } = npc;

    switch (npc.kind) {
      case NpcSourceKind.Scene:
        return {
          label: t`Remove ${name} from this scene`,
          onRemove: () =>
            void changeWithUndo(
              t`Removed ${name} from this scene`,
              () => setForScene(id, false),
              () => setForScene(id, true),
            ),
        };
      case NpcSourceKind.Session:
        return {
          label: t`Remove ${name} from this session`,
          onRemove: () =>
            void changeWithUndo(
              t`Removed ${name} from this session`,
              () => setForSession(id, false),
              () => setForSession(id, true),
            ),
        };
      default:
        return null;
    }
  };

  // What would change nothing is left out: who is there already, or for good already
  const unchanged = new Set(
    npcs
      .filter(({ kind }) => mode === AddMode.Session || kind === NpcSourceKind.Scene || kind === NpcSourceKind.Plot)
      .map(({ id }) => id),
  );
  const add = (npcId: string) => {
    const change = mode === AddMode.Session ? setForSession(npcId, true, !hasRun) : setForScene(npcId, true);
    void change.catch(showError);
  };

  return (
    <LinkedSection labelledBy="run-npcs-heading">
      <Heading level={3} size={HeadingSize.Small} id="run-npcs-heading">
        {t`NPCs`}
      </Heading>
      {text && <ArticleMarkdown language={language}>{text}</ArticleMarkdown>}
      {npcs.length > 0 ? (
        <LinkedItems aria-labelledby="run-npcs-heading">
          {npcs.map((npc) => {
            const role = roles.get(npc.id);
            const { plotName } = npc;

            return (
              <LinkedRow
                key={npc.id}
                title={<EntryRefLink reference={{ kind: LinkKind.Article, id: npc.id }}>{npc.name}</EntryRefLink>}
                remove={removalOf(npc)}
              >
                {role && <LinkedDetail>{role}</LinkedDetail>}
                {plotName && <LinkedDetail>{t`From ${plotName}`}</LinkedDetail>}
                {npc.kind === NpcSourceKind.Session && <LinkedDetail>{t`Only this session`}</LinkedDetail>}
              </LinkedRow>
            );
          })}
        </LinkedItems>
      ) : (
        <Text color={TextColor.Muted}>{t`No NPC in this scene yet.`}</Text>
      )}
      <NpcAddRow>
        <SegmentedControl
          aria-label={t`How long the NPC stays`}
          options={[
            { value: AddMode.Session, label: t`This session` },
            { value: AddMode.Scene, label: t`Always in this scene` },
          ]}
          value={mode}
          onValueChange={(next) => setMode(next as AddMode)}
        />
        <NpcAddTarget>
          <NpcPicker npcs={choices.filter(({ id }) => !unchanged.has(id))} onPick={add} />
        </NpcAddTarget>
      </NpcAddRow>
    </LinkedSection>
  );
}
