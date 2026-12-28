import type { PartyCharacter } from '../encounters/character-chips';
import { CombatantSide } from '../encounters/combatant-side';
import { combatantInputOf, type CombatantRow, combatantRowsOf } from '../encounters/combatant-row';

export type AddedRow = CombatantRow & { isIn: boolean };

export type LineUpCharacter = PartyCharacter & {
  readonly takesPart: boolean;
  readonly companionArticleId?: string | null;
};

type FighterRef = { readonly characterId: string | null; readonly npcId: string | null; readonly side: string };

type Identity = Pick<LineUpCharacter, 'characterId' | 'companionArticleId'>;

export function isInFight(fighters: readonly FighterRef[], { characterId, companionArticleId }: Identity): boolean {
  return fighters.some(
    (fighter) => fighter.characterId === characterId || (!!companionArticleId && fighter.npcId === companionArticleId),
  );
}

// An NPC that joined the group during the fight still stands there as before. Adding it brings its side and its sheet.
export function canJoinFight(fighters: readonly FighterRef[], { characterId, companionArticleId }: Identity): boolean {
  return !fighters.some(
    (fighter) => fighter.characterId === characterId && !(companionArticleId && fighter.side === CombatantSide.Enemy),
  );
}

export type PreparedCombatant = Omit<CombatantRow, 'id' | 'loot'> & { id: string };

type SavedCombatant = {
  readonly id: string;
  readonly name: string;
  readonly side: string;
  readonly quantity: number;
  readonly entryId: string | null | undefined;
  readonly statblockId: string | null | undefined;
  readonly npcId: string | null | undefined;
};

export function preparedCombatantsOf(combatants: readonly SavedCombatant[]): PreparedCombatant[] {
  return combatantRowsOf(combatants.map((combatant) => ({ ...combatant, loot: [] }))).map((row, index) => ({
    ...row,
    id: combatants[index]!.id,
  }));
}

// Null keeps the number of the encounter
type CombatantChoice = { isIn: boolean; quantity: number | null };

// Only what was chosen here, so that everything else follows the encounter
export type LineUp = {
  characters: ReadonlyMap<string, boolean>;
  combatants: ReadonlyMap<string, CombatantChoice>;
  added: readonly AddedRow[];
};

export const emptyLineUp: LineUp = { characters: new Map(), combatants: new Map(), added: [] };

const asPrepared: CombatantChoice = { isIn: true, quantity: null };

export function isChanged({ characters, combatants, added }: LineUp): boolean {
  return characters.size > 0 || combatants.size > 0 || added.length > 0;
}

export function takesPart({ characters }: LineUp, character: LineUpCharacter): boolean {
  return characters.get(character.characterId) ?? character.takesPart;
}

export function withCharacters(
  lineUp: LineUp,
  party: readonly LineUpCharacter[],
  chosenIds: readonly string[],
): LineUp {
  const choices = party
    .filter((character) => character.takesPart !== chosenIds.includes(character.characterId))
    .map((character) => [character.characterId, !character.takesPart] as const);
  return { ...lineUp, characters: new Map(choices) };
}

export function choiceOf({ combatants }: LineUp, { id, quantity }: PreparedCombatant) {
  const choice = combatants.get(id) ?? asPrepared;
  return { isIn: choice.isIn, quantity: choice.quantity ?? quantity };
}

export function withCombatant(
  lineUp: LineUp,
  { id, quantity }: PreparedCombatant,
  change: Partial<{ isIn: boolean; quantity: number }>,
): LineUp {
  const changed = { ...(lineUp.combatants.get(id) ?? asPrepared), ...change };
  const choice = { ...changed, quantity: changed.quantity === quantity ? null : changed.quantity };
  const others = [...lineUp.combatants].filter(([candidate]) => candidate !== id);
  const isPrepared = choice.isIn && choice.quantity === null;
  return { ...lineUp, combatants: new Map(isPrepared ? others : [...others, [id, choice]]) };
}

export function addedInputOf(added: readonly AddedRow[]) {
  return added.filter(({ isIn }) => isIn).map(({ isIn: _, ...row }) => combatantInputOf(row));
}

export function selectionInputOf({ characters, combatants, added }: LineUp) {
  return {
    characters: [...characters].map(([characterId, isIn]) => ({ characterId, takesPart: isIn })),
    combatants: [...combatants].flatMap(([combatantId, { isIn, quantity }]) => {
      const chosen = isIn ? quantity : 0;
      return chosen === null ? [] : [{ combatantId, quantity: chosen }];
    }),
    added: addedInputOf(added),
  };
}
