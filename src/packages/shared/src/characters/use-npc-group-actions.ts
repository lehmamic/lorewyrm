import { useLingui } from '@lingui/react/macro';

import { toast } from '@lorewyrm/design-system';

import { useUndoToast } from '../feedback/use-undo-toast';
import { useAddNpcToGroupMutation } from './use-add-npc-to-group-mutation';
import { useAnswerNpcReturnMutation } from './use-answer-npc-return-mutation';
import { useReturnCharacterToNpcMutation } from './use-return-character-to-npc-mutation';
import { useWithdrawNpcReturnMutation } from './use-withdraw-npc-return-mutation';

type Attempt = (action: () => Promise<unknown>) => Promise<boolean>;

export type NpcGroupActions = ReturnType<typeof useNpcGroupActions>;

export function useNpcGroupActions(attempt: Attempt) {
  const { t } = useLingui();
  const showUndo = useUndoToast();
  const adding = useAddNpcToGroupMutation();
  const returning = useReturnCharacterToNpcMutation();
  const answering = useAnswerNpcReturnMutation();
  const withdrawing = useWithdrawNpcReturnMutation();

  const addToGroup = async (articleId: string, name: string, ownerId: string | null) => {
    let character: Awaited<ReturnType<typeof adding.execute>>['addNpcToGroup']['character'];
    const isAdded = await attempt(async () => {
      character = (await adding.execute({ input: { articleId, ownerId } })).addNpcToGroup.character;
    });
    if (isAdded && character) {
      const { id, owner, viewerIsOwner } = character;
      const title = t`${name} now accompanies the group`;
      if (owner && !viewerIsOwner) {
        toast({ title });
      } else {
        showUndo({ title, onUndo: () => void attempt(() => returning.execute({ input: { id } })) });
      }
    }
    return isAdded;
  };

  const returnToNpc = async (id: string, name: string, ownerId: string | null) => {
    let articleId: string | null | undefined;
    const isDone = await attempt(async () => {
      articleId = (await returning.execute({ input: { id } })).returnCharacterToNpc.character?.npcArticleId;
    });
    if (!isDone) {
      return;
    }
    if (articleId) {
      const npc = articleId;
      showUndo({
        title: t`${name} is an NPC again`,
        onUndo: () => void attempt(() => adding.execute({ input: { articleId: npc, ownerId } })),
      });
    } else {
      showUndo({
        title: t`Asked the player of ${name}`,
        description: t`The character becomes an NPC again when the player agrees.`,
        onUndo: () => void attempt(() => withdrawing.execute({ input: { id } })),
      });
    }
  };

  const withdrawNpcReturn = async (id: string, name: string) => {
    if (await attempt(() => withdrawing.execute({ input: { id } }))) {
      showUndo({
        title: t`Withdrew the request for ${name}`,
        onUndo: () => void attempt(() => returning.execute({ input: { id } })),
      });
    }
  };

  const answerNpcReturn = async (id: string, name: string, agrees: boolean) => {
    const isAnswered = await attempt(() => answering.execute({ input: { id, agrees } }));
    if (isAnswered) {
      toast({ title: agrees ? t`${name} is an NPC again` : t`${name} stays your character` });
    }
    return isAnswered;
  };

  return {
    addToGroup,
    returnToNpc,
    withdrawNpcReturn,
    answerNpcReturn,
    isAddingToGroup: adding.isProcessing,
    isChangingNpcReturn: returning.isProcessing || answering.isProcessing || withdrawing.isProcessing,
  };
}
