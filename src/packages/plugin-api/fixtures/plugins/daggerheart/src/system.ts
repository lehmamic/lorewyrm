import { definePlugin, type Entry, type HostApiV1, type RollResult } from '@lorewyrm/plugin-api';

type ClassData = { evasion: number; hitPoints: number };
type ArmorData = { score: number; major: number; severe: number };

function entriesOfType(ids: string[], type: string, host: HostApiV1) {
  return ids.map((id) => host.entries.get<Entry>(id)).filter((entry): entry is Entry => entry?.type === type);
}

export default definePlugin({
  deriveStats(character, host) {
    const ids = character.entries.map((entry) => entry.id);
    const [classEntry] = entriesOfType(ids, 'class', host);
    if (!classEntry) {
      throw new Error('A Daggerheart character needs a class.');
    }
    const classData = classEntry.data as ClassData;
    const armor = entriesOfType(ids, 'armor', host)[0]?.data as ArmorData | undefined;
    const level = character.level ?? 1;
    return {
      values: {
        evasion: classData.evasion,
        armorScore: armor?.score ?? 0,
        majorThreshold: (armor?.major ?? 0) + level,
        severeThreshold: (armor?.severe ?? 0) + level,
      },
      resources: {
        hitPoints: { max: classData.hitPoints },
        stress: { max: 6 },
        hope: { max: 6 },
      },
    };
  },

  resolveRoll(request, host): RollResult {
    if (request.roll.type !== 'duality') {
      throw new Error(`Unknown roll type ${request.roll.type}`);
    }
    const trait = request.character?.values[request.roll.stat] ?? 0;
    const sides = request.roll.sides ?? 12;
    const hope = host.random.int(sides);
    const fear = host.random.int(sides);
    const total = hope + fear + trait + (request.roll.bonus ?? 0);
    const difficulty = request.roll.difficulty ?? request.target?.difficulty;
    const critical = hope === fear;
    const outcome = critical
      ? 'critical-success'
      : difficulty === undefined
        ? null
        : total >= difficulty
          ? 'success'
          : 'failure';
    return {
      type: 'duality',
      total,
      dice: [
        { sides, value: hope, kept: true, tag: 'hope' },
        { sides, value: fear, kept: true, tag: 'fear' },
      ],
      outcome,
      tags: critical ? ['critical'] : [hope > fear ? 'with-hope' : 'with-fear'],
    };
  },
});
