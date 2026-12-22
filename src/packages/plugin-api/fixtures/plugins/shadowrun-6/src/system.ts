import { type CharacterEntry, definePlugin, type Entry, type HostApiV1 } from '@lorewyrm/plugin-api';

const fullEssence = 600;

type AugmentationData = { essencePerRating: number };

function entryOf(owned: CharacterEntry, host: HostApiV1) {
  const entry = host.entries.get<Entry>(owned.id);
  if (!entry) {
    throw new Error(`Unknown entry ${owned.id}`);
  }
  return entry;
}

function essenceCost(owned: CharacterEntry, host: HostApiV1): number {
  const entry = entryOf(owned, host);
  const own = Math.round(((entry.data as AugmentationData | undefined)?.essencePerRating ?? 0) * (owned.rating ?? 1));
  return own + (owned.children ?? []).reduce((total, child) => total + essenceCost(child, host), 0);
}

function capacityOverflow(owned: CharacterEntry, host: HostApiV1): number {
  const slots = entryOf(owned, host).capacity?.slots ?? [];
  const children = owned.children ?? [];
  const own = slots.reduce((overflow, slot) => {
    const used = children
      .filter((child) => child.slot === slot.id)
      .reduce((total, child) => total + (entryOf(child, host).capacity?.size ?? 1) * (child.rating ?? 1), 0);
    return overflow + Math.max(0, used - slot.size);
  }, 0);
  return own + children.reduce((total, child) => total + capacityOverflow(child, host), 0);
}

export default definePlugin({
  deriveStats(character, host) {
    const values = character.values;
    const essence = fullEssence - character.entries.reduce((total, owned) => total + essenceCost(owned, host), 0);
    const overflow = character.entries.reduce((total, owned) => total + capacityOverflow(owned, host), 0);
    return {
      values: {
        essence,
        initiative: (values.reaction ?? 0) + (values.intuition ?? 0),
        magic: Math.max(0, (values.magic ?? 0) - Math.ceil((fullEssence - essence) / 100)),
        capacityOverflow: overflow,
      },
      resources: {
        physicalMonitor: { max: 8 + Math.ceil((values.body ?? 0) / 2) },
        stunMonitor: { max: 8 + Math.ceil((values.willpower ?? 0) / 2) },
        edge: { max: values.edge ?? 1 },
      },
      tags: overflow > 0 ? ['over-capacity'] : [],
    };
  },

  resolveRoll(request, host) {
    const roll = request.roll;
    if (roll.type !== 'pool') {
      throw new Error(`Unknown roll type ${roll.type}`);
    }
    const size = roll.pool.reduce((total, key) => total + (request.character?.values[key] ?? 0), 0) + (roll.bonus ?? 0);
    const result = host.dice.roll({ count: Math.max(0, size), sides: roll.sides ?? 6 });
    const hitOn = roll.hitOn ?? 5;
    const hits = result.rolls.filter((value) => value >= hitOn).length;
    const ones = result.rolls.filter((value) => value === 1).length;
    const glitch = ones * 2 > result.rolls.length;
    const threshold = roll.threshold ?? request.target?.threshold ?? 1;
    const tags = glitch ? [hits === 0 ? 'critical-glitch' : 'glitch'] : [];
    return {
      type: 'pool',
      total: null,
      successes: hits,
      dice: result.dice,
      outcome: glitch && hits === 0 ? 'critical-failure' : hits >= threshold ? 'success' : 'failure',
      tags,
    };
  },

  advanceCost(request) {
    return request.to * 5;
  },
});
