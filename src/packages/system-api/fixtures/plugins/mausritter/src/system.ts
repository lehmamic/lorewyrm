import { type CharacterEntry, definePlugin, type Entry, type HostApiV1 } from '@dm-tool/system-api';

function entryOf(owned: CharacterEntry, host: HostApiV1) {
  const entry = host.entries.get<Entry>(owned.id);
  if (!entry) {
    throw new Error(`Unknown entry ${owned.id}`);
  }
  return entry;
}

function usedSlots(character: { entries: CharacterEntry[] }, host: HostApiV1) {
  const used: Record<string, number> = {};
  for (const owned of character.entries) {
    if (owned.slot) {
      used[owned.slot] = (used[owned.slot] ?? 0) + (entryOf(owned, host).capacity?.size ?? 1) * (owned.quantity ?? 1);
    }
  }
  return used;
}

export default definePlugin({
  deriveStats(character, host) {
    const mouse = character.entries.map((owned) => entryOf(owned, host)).find((entry) => entry.type === 'body');
    const slots = mouse?.capacity?.slots ?? [];
    const used = usedSlots(character, host);
    const free = slots.reduce((total, slot) => total + slot.size - (used[slot.id] ?? 0), 0);
    const overflowing = slots.some((slot) => (used[slot.id] ?? 0) > slot.size);
    return {
      values: {
        str: character.values.str ?? 0,
        dex: character.values.dex ?? 0,
        wil: character.values.wil ?? 0,
        freeSlots: free,
      },
      resources: { hitProtection: { max: character.values.hp ?? 0 } },
      tags: overflowing || free < 0 ? ['encumbered'] : [],
    };
  },

  resolveRoll(request, host) {
    if (request.roll.type !== 'roll-under') {
      throw new Error(`Unknown roll type ${request.roll.type}`);
    }
    const target = request.character?.values[request.roll.stat] ?? 0;
    const roll = host.dice.roll(request.roll.dice ?? '1d20');
    return {
      type: 'roll-under',
      total: roll.total,
      dice: roll.dice,
      outcome: roll.total <= target ? 'success' : 'failure',
      details: { target },
    };
  },
});
