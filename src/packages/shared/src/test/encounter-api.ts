import {
  type CampaignFixture,
  combatantFixture,
  type EncounterFixture,
  encounterFixture,
  encounterRatingFixture,
  encounterSceneFixture,
  type FixtureApiOptions,
  hazardFixture,
} from './api-fixtures';

type CombatantInput = {
  id: string | null;
  side: string;
  quantity: number;
  loot: { entryId: string | null; text: string | null; count?: number; carriers: number | null }[];
};
type Input = Record<string, unknown> & { id: string };

export function createEncounterMutations(campaign: CampaignFixture, scenes: Record<string, string> = {}) {
  const calls: { name: string; input: Input }[] = [];
  const failures = new Map<string, string>();
  const deleted = new Map<string, EncounterFixture>();
  let created = 0;

  const sceneOf = (id: string) => encounterSceneFixture(id, scenes[id] ?? id);
  const sessionOf = (id: unknown) =>
    typeof id === 'string'
      ? {
          __typename: 'EncounterSession',
          sessionId: id,
          title: campaign.sessions.find((session) => session.id === id)?.title ?? id,
        }
      : null;

  const hazardsOf = (hazards: unknown) =>
    ((hazards as { id: string | null }[] | undefined) ?? []).map((hazard) =>
      hazardFixture({ ...hazard, id: hazard.id ?? `hazard-new-${++created}` }),
    );

  const apply = (name: string, input: Input, encounter: EncounterFixture): Partial<EncounterFixture> => {
    switch (name) {
      case 'renameEncounter':
        return { title: input.title as string };
      case 'changeEncounterCombatants': {
        const combatants = (input.combatants as CombatantInput[]).map((combatant) =>
          combatantFixture({
            ...combatant,
            id: combatant.id ?? `combatant-new-${++created}`,
            loot: combatant.loot.map((item) => ({
              __typename: 'LootItem',
              ...item,
              count: item.count ?? 1,
              carriers: item.carriers || null,
            })),
          }),
        );
        const enemies = combatants
          .filter(({ side }) => side === 'ENEMY')
          .reduce((sum, { quantity }) => sum + quantity, 0);
        return {
          combatants,
          rating: encounterRatingFixture(enemies === 0 ? 'trivial' : enemies > 2 ? 'high' : 'low', enemies * 100),
        };
      }
      case 'changeEncounterHazards':
        return { hazards: hazardsOf(input.hazards) };
      case 'changeEncounterParticipants': {
        const ids = input.participantIds as string[] | null;
        return {
          usesActiveParty: ids === null,
          party: encounter.party.map((character) => ({
            ...character,
            takesPart: ids ? ids.includes(character.characterId) : character.status === 'ACTIVE',
          })),
        };
      }
      case 'setEncounterPlayed':
        return { isPlayed: input.isPlayed as boolean };
      case 'setEncounterScene': {
        const sceneId = input.sceneId as string;
        const others = encounter.scenes.filter(({ articleId }) => articleId !== sceneId);
        return { scenes: input.isAssigned ? [...others, sceneOf(sceneId)] : others };
      }
      case 'linkEncounterToSession':
        return { session: sessionOf(input.sessionId) };
      default:
        return {};
    }
  };

  const onMutation: FixtureApiOptions['onMutation'] = (operation, variables) => {
    const name = operation.replace(/^use|Mutation$/g, '');
    const field = name[0]!.toLowerCase() + name.slice(1);
    const input = variables.input as Input;
    calls.push({ name: field, input });
    const message = failures.get(field);

    if (message) {
      const error = { __typename: 'ValidationError', __isError: 'ValidationError', message };
      return { [field]: { encounter: null, id: null, errors: [error] } };
    }
    if (field === 'createEncounter') {
      const encounter = encounterFixture({
        id: `encounter-${campaign.encounters.length + 1}`,
        title: input.title,
        scenes: (input.sceneIds as string[]).map(sceneOf),
        hazards: hazardsOf(input.hazards),
        session: sessionOf(input.sessionId),
        rating: encounterRatingFixture('trivial', 0),
      });
      campaign.encounters = [...campaign.encounters, encounter];
      return { [field]: { encounter, errors: null } };
    }
    if (field === 'deleteEncounter') {
      deleted.set(
        input.id,
        campaign.encounters.find(({ id }) => id === input.id)!,
      );
      campaign.encounters = campaign.encounters.filter(({ id }) => id !== input.id);
      return { [field]: { id: input.id, errors: null } };
    }
    if (field === 'restoreEncounter') {
      campaign.encounters = [...campaign.encounters, deleted.get(input.id)!];
    }

    campaign.encounters = campaign.encounters.map((encounter) =>
      encounter.id === input.id ? { ...encounter, ...apply(field, input, encounter) } : encounter,
    );
    return { [field]: { encounter: campaign.encounters.find(({ id }) => id === input.id), errors: null } };
  };

  return { onMutation, calls, failures };
}
