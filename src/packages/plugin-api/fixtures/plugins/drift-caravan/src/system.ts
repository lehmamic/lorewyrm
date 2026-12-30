import {
  type CharacterDraft,
  chosenOptions,
  coinsFor,
  definePlugin,
  type Entry,
  type FacilityOrder,
  type FacilitySize,
  type FacilityTerms,
  type HoldingTerms,
  type HostApiV1,
  type InventoryItem,
  type LocalizedText,
  type OpenChoice,
  openChoices,
  purchasedRole,
  type Shop,
  shopAccount,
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

function shopOf(coins: number): Shop {
  return {
    entries: { types: ['gear', 'tool'] },
    price: 'cost',
    bundles: { path: 'packs', count: 'count', price: 'cost', label: 'name' },
    currencies: [
      { key: 'mk', label: { en: 'MK', de: 'MK' }, value: 10 },
      { key: 'kn', label: { en: 'kn', de: 'Kn' }, value: 1 },
    ],
    budget: [{ currency: 'mk', amount: coins }],
  };
}

function purse(coins: number, character: CharacterDraft, host: HostApiV1): { coins: number; knots: number } {
  const shop = shopOf(coins);
  const { left } = shopAccount(shop, character, (id) => host.entries.get<Entry>(id));
  const held = Object.fromEntries(coinsFor(shop, left).map(({ currency, amount }) => [currency, amount]));
  return { coins: held.mk ?? 0, knots: held.kn ?? 0 };
}

type StationRule = {
  fromLevel: number;
  turnDays: number;
  yard: number;
  rooms: { level: number; max: number }[];
  events: string[];
};

type StationRoom = {
  group: 'yard' | 'rooms';
  copies?: number;
  role?: string;
  fromLevel?: number;
  sizes: FacilitySize[];
  orders?: (Omit<FacilityOrder, 'description'> & { description: LocalizedText })[];
};

function roomTerms(room: StationRoom, character: CharacterDraft, host: HostApiV1): FacilityTerms {
  const { role, fromLevel } = room;
  const roleName = role ? host.localize(host.entries.get<Entry>(role)?.name ?? { en: role }) : '';
  return {
    limit: room.group,
    ...(room.copies ? { copies: room.copies } : {}),
    requirements: [
      ...(role
        ? [
            {
              text: host.localize({ en: `Role: ${roleName}`, de: `Aufgabe: ${roleName}` }),
              met: character.entries.some(({ id }) => id === role),
            },
          ]
        : []),
      ...(fromLevel
        ? [
            {
              text: host.localize({ en: `At least level ${fromLevel}`, de: `Mindestens Stufe ${fromLevel}` }),
              met: (character.level ?? 1) >= fromLevel,
            },
          ]
        : []),
    ],
    sizes: room.sizes,
    orders: (room.orders ?? []).map((order) => ({ ...order, description: host.localize(order.description) })),
  };
}

function stationOf(
  rule: StationRule,
  facilities: readonly string[],
  character: CharacterDraft,
  host: HostApiV1,
): HoldingTerms {
  const rooms = rule.rooms.filter(({ level }) => level <= (character.level ?? 1)).map(({ max }) => max);
  return {
    turnDays: rule.turnDays,
    limits: [
      { id: 'yard', label: host.localize({ en: 'Yard', de: 'Hof' }), max: rule.yard },
      { id: 'rooms', label: host.localize({ en: 'Rooms', de: 'Räume' }), max: Math.max(0, ...rooms) },
    ],
    facilities: Object.fromEntries(
      facilities.flatMap((id) => {
        const room = host.entries.get<Entry>(id)?.data as StationRoom | undefined;
        return room ? [[id, roomTerms(room, character, host)]] : [];
      }),
    ),
    events: rule.events,
  };
}

export default definePlugin({
  deriveStats(character, host) {
    const { coins, items } = startingKit(character, host);
    for (const { id, as: role, quantity = 1 } of character.entries) {
      if (role === purchasedRole || id.startsWith('drift-caravan:gear:')) {
        items[id] = (items[id] ?? 0) + quantity;
      }
    }
    const inventory: Record<string, InventoryItem> =
      character.play?.inventory ??
      Object.fromEntries(
        Object.entries(items).map(([entry, quantity]) => [
          entry.slice(entry.lastIndexOf(':') + 1),
          { entry, quantity },
        ]),
      );
    return { values: { ...character.values, ...purse(coins, character, host) }, inventory };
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

  readStatblock({ data = {} }) {
    return {
      ...(typeof data.grit === 'number' ? { grit: data.grit } : {}),
      ...(typeof data.harm === 'string' ? { harm: data.harm } : {}),
    };
  },

  describeStatblock({ data }, host) {
    const grit = typeof data.grit === 'number' ? String(data.grit) : '';
    const harm = typeof data.harm === 'string' ? data.harm : '';
    const label = host.localize({ en: 'Grit', de: 'Zähigkeit' });
    return {
      summary: `${label} ${grit}`,
      facts: [
        { label, value: grit },
        { label: host.localize({ en: 'Harm', de: 'Schaden' }), value: harm },
      ].filter((fact) => fact.value !== ''),
      scores: [],
      sections: [],
      values: {},
    };
  },

  options({ step, character }, host) {
    const choices = step in stepChoices ? { choices: asked(step, character, host) } : {};
    return step === 'gear' ? { ...choices, shop: shopOf(startingKit(character, host).coins) } : choices;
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

  holding({ character, facilities, rules }, host) {
    const rule = rules
      .map((id) => host.entries.get<Entry>(id)?.data as StationRule | undefined)
      .find((data) => data !== undefined);
    return rule && (character.level ?? 1) >= rule.fromLevel
      ? { holding: stationOf(rule, facilities, character, host) }
      : {};
  },
});
