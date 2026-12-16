export const maxPlannedPlayers = 12;

export type PartyDraft = {
  name: string;
  plannedPlayers: string[];
};

export const emptyParty: PartyDraft = { name: '', plannedPlayers: [] };

export function partyDraftOf(party: {
  readonly name?: string | null;
  readonly plannedPlayers: ReadonlyArray<string>;
}): PartyDraft {
  return { name: party.name ?? '', plannedPlayers: [...party.plannedPlayers] };
}

export function toPartyInput(party: PartyDraft) {
  return { name: party.name.trim() || null, plannedPlayers: party.plannedPlayers };
}
