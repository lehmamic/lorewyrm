import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { useState } from 'react';

import {
  Button,
  ControlSize,
  Heading,
  HeadingSize,
  RadioGroup,
  RadioGroupItem,
  Spinner,
  Text,
  TextColor,
} from '@lorewyrm/design-system';

import { useChangeWithUndo } from '../feedback/use-change-with-undo';
import { useErrorToast } from '../feedback/use-error-toast';
import { EntryRefLink } from '../links/entry-ref-link';
import { useLinkIndex } from '../links/link-index-context';
import { LinkKind } from '../links/link-kind';
import { LinkedRow, LinkedSection } from '../lists/linked-list';
import { LinkedDetail, LinkedItems } from '../lists/linked-list.styled';
import type { useNpcChoices_campaign$key } from '../npcs/__generated__/useNpcChoices_campaign.graphql';
import { NpcPicker } from '../npcs/npc-picker';
import { useNpcChoices } from '../npcs/use-npc-choices';
import { useSetArticleNpcMutation } from '../npcs/use-set-article-npc-mutation';
import { QueryBoundary } from '../relay/query-boundary';
import type { useCompanionIds_campaign$key } from './__generated__/useCompanionIds_campaign.graphql';
import { type NpcMention, NpcSourceKind, type SceneNpc, sceneNpcs } from './scene-npcs';
import { NpcAddForm } from './scene-tab.styled';
import { useCompanionIds } from './use-companion-ids';
import { useSceneArticle } from './use-scene-article';
import type { useSessionNpcs } from './use-session-npcs';
import { useSetSessionNpcMutation } from './use-set-session-npc-mutation';

const AddMode = {
  Session: 'session' as AddMode,
  Scene: 'scene' as AddMode,
};
type AddMode = 'session' | 'scene';

type SceneNpcBlockProps = {
  sceneId: string;
  combatants: readonly NpcMention[];
  campaign: useNpcChoices_campaign$key & useCompanionIds_campaign$key;
  session: ReturnType<typeof useSessionNpcs>;
};

function SceneNpcList({
  sceneId,
  combatants,
  campaign,
  session: { sessionId, hasRun, npcs: added },
}: SceneNpcBlockProps) {
  const { t } = useLingui();
  const { content, language, assigned } = useSceneArticle(sceneId);
  const choices = useNpcChoices(campaign);
  const companionIds = useCompanionIds(campaign);
  const [isAdding, setIsAdding] = useState(false);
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
    <>
      {npcs.length > 0 && (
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
      )}
      <Button
        size={ControlSize.Small}
        iconStart={<Plus aria-hidden />}
        aria-expanded={isAdding}
        onClick={() => setIsAdding(!isAdding)}
      >
        {t`Add an NPC`}
      </Button>
      {isAdding && (
        <NpcAddForm>
          <RadioGroup
            aria-label={t`How long the NPC stays`}
            value={mode}
            onValueChange={(next) => setMode(next as AddMode)}
          >
            <RadioGroupItem value={AddMode.Session} label={t`This session`} />
            <RadioGroupItem value={AddMode.Scene} label={t`Always in this scene`} />
          </RadioGroup>
          <NpcPicker label={t`NPC`} npcs={choices.filter(({ id }) => !unchanged.has(id))} onPick={add} />
        </NpcAddForm>
      )}
    </>
  );
}

export function SceneNpcBlock(props: SceneNpcBlockProps) {
  const { t } = useLingui();

  return (
    <LinkedSection labelledBy="run-npcs-heading">
      <Heading level={2} size={HeadingSize.Small} id="run-npcs-heading">
        {t`NPCs`}
      </Heading>
      <QueryBoundary
        key={props.sceneId}
        fallback={<Spinner label={t`Loading`} />}
        errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
      >
        <SceneNpcList {...props} />
      </QueryBoundary>
    </LinkedSection>
  );
}
