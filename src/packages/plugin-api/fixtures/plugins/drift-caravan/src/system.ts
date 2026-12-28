import {
  type CharacterDraft,
  chosenOptions,
  definePlugin,
  type Entry,
  type HostApiV1,
  type InventoryItem,
  type OpenChoice,
  openChoices,
} from '@lorewyrm/plugin-api';

// The kit asks for no tool of its own, the craft of the role already names it.
const linkedChoices: Partial<Record<string, string>> = { 'kit-tool': 'craft' };

const stepChoices: Partial<Record<string, string[]>> = {
  role: ['craft'],
  gear: ['kit', 'kit-tool', 'kit-instrument'],
};

const requiredEntries: Partial<Record<string, { prefix: string; en: string; de: string }>> = {
  role: { prefix: 'drift-caravan:role:', en: 'Choose a role.', de: 'Wähle eine Aufgabe.' },
  home: { prefix: 'drift-caravan:home:', en: 'Choose a home.', de: 'Wähle eine Heimat.' },
};

function idPart(key: string): string {
  return key.slice(key.lastIndexOf('#') + 1);
}

function open(character: CharacterDraft, host: HostApiV1): OpenChoice[] {
  return openChoices(character, (id) => host.entries.get<Entry>(id));
}

function asked(step: string, character: CharacterDraft, host: HostApiV1): OpenChoice[] {
  const ids = stepChoices[step] ?? [];
  return open(character, host).filter(({ key }) => ids.includes(idPart(key)) && !(idPart(key) in linkedChoices));
}

function isAnswered({ key }: OpenChoice, character: CharacterDraft): boolean {
  const selection = character.choices[key];
  return (selection?.options?.length ?? 0) + (selection?.entries?.length ?? 0) > 0;
}

function startingKit(character: CharacterDraft, host: HostApiV1): { coins: number; items: Record<string, number> } {
  const items: Record<string, number> = {};
  const add = (entry: string, quantity: number) => {
    items[entry] = (items[entry] ?? 0) + quantity;
  };
  let coins = 0;
  for (const { key, choice } of open(character, host)) {
    if (idPart(key) !== 'kit') {
      continue;
    }
    const owner = key.slice(0, key.lastIndexOf('#'));
    for (const grant of chosenOptions(choice, character.choices[key]).flatMap(({ grants = [] }) => grants)) {
      if (grant.type === 'currency') {
        coins += grant.amount;
      } else if (grant.type === 'entry') {
        add(grant.entry, grant.quantity ?? 1);
      } else if (grant.type === 'choice') {
        const id = linkedChoices[grant.choice.id] ?? grant.choice.id;
        character.choices[`${owner}#${id}`]?.entries?.forEach((entry) => add(entry, 1));
      }
    }
  }
  return { coins, items };
}

export default definePlugin({
  deriveStats(character, host) {
    const { coins, items } = startingKit(character, host);
    const added = character.entries.filter(({ id }) => id.startsWith('drift-caravan:gear:'));
    const inventory: Record<string, InventoryItem> =
      character.play?.inventory ??
      Object.fromEntries(
        [...Object.entries(items), ...added.map(({ id }) => [id, 1] as const)].map(([entry, quantity]) => [
          entry.slice(entry.lastIndexOf(':') + 1),
          { entry, quantity },
        ]),
      );
    return { values: { ...character.values, coins }, inventory };
  },

  resolveRoll(request, host) {
    const roll = request.roll;
    if (roll.type !== 'check') {
      throw new Error(`Unknown roll type ${roll.type}`);
    }
    const rolled = host.dice.roll(roll.dice ?? '2d6');
    const total = rolled.total + (request.character?.values[roll.stat] ?? 0);
    return {
      type: 'check',
      total,
      dice: rolled.dice,
      outcome: total >= (roll.difficulty ?? 7) ? 'success' : 'failure',
    };
  },

  describeRolls: () => [],

  options({ step, character }, host) {
    return step in stepChoices ? { choices: asked(step, character, host) } : {};
  },

  validateStep({ step, character }, host) {
    const required = requiredEntries[step];
    const missingEntry =
      required && !character.entries.some(({ id }) => id.startsWith(required.prefix))
        ? [{ code: 'missing-entry', message: host.localize({ en: required.en, de: required.de }) }]
        : [];
    const missingPicks = asked(step, character, host)
      .filter((one) => !one.choice.optional && !isAnswered(one, character))
      .map(({ key, choice }) => {
        const label = host.localize(choice.label ?? { en: choice.id });
        return {
          code: 'missing-choice',
          choice: key,
          message: host.localize({ en: `${label}: choose one.`, de: `${label}: Wähle eines.` }),
        };
      });
    return [...missingEntry, ...missingPicks];
  },
});
