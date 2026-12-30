import { CharacterStatus } from '../characters/character-status';

type PartyCandidate = {
  readonly status: string;
  readonly owner: unknown;
  readonly npcArticleId: string | null | undefined;
  readonly isCompanion: boolean;
};

export function isInParty({ status, owner, npcArticleId, isCompanion }: PartyCandidate): boolean {
  return (status as CharacterStatus) === CharacterStatus.Active && Boolean(owner || isCompanion) && !npcArticleId;
}
