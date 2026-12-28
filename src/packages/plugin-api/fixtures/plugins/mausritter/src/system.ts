import {
  type CharacterDraft,
  type CharacterEntry,
  definePlugin,
  type Entry,
  type HostApiV1,
  type LocalizedText,
  openChoices,
  type StatblockData,
  type StatblockReadRequest,
  type StatblockScores,
  type StepIssue,
} from '@lorewyrm/plugin-api';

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

function bodyIssues(character: CharacterDraft, host: HostApiV1): StepIssue[] {
  return character.entries.some((owned) => entryOf(owned, host).type === 'body')
    ? []
    : [{ code: 'missing-body', message: host.localize({ en: 'Choose a body.', de: 'Wähle einen Körper.' }) }];
}

function rollIssues(character: CharacterDraft, host: HostApiV1): StepIssue[] {
  return openChoices(character, (id) => host.entries.get<Entry>(id))
    .filter(({ key }) => !character.choices[key])
    .map(({ key, choice }) => {
      const label = host.localize(choice.label ?? { en: choice.id });
      return {
        code: 'missing',
        choice: key,
        message: host.localize({ en: `${label}: roll the dice.`, de: `${label}: Würfle.` }),
      };
    });
}

const attributes = ['str', 'dex', 'wil'] as const;

function integers(data: Record<string, unknown>, keys: readonly string[]) {
  return Object.fromEntries(
    keys.flatMap((key) => (Number.isInteger(data[key]) ? [[key, data[key] as number] as const] : [])),
  );
}

const bonusKeys = [...attributes, 'hp', 'armour'] as const;

type Talent = {
  id: string;
  label: LocalizedText;
  description: LocalizedText;
  adds?: Partial<Record<(typeof bonusKeys)[number], number>>;
  opens?: TalentChoice;
};

type TalentChoice = { id: string; label: LocalizedText; count: number; options: Talent[] };

function pickedOf(choice: TalentChoice, picks: StatblockReadRequest['choices']) {
  return choice.options.filter((option) => picks?.[choice.id]?.options?.includes(option.id));
}

function talentChoices({ data, choices }: StatblockReadRequest): TalentChoice[] {
  const withOpened = (choice: TalentChoice): TalentChoice[] => [
    choice,
    ...pickedOf(choice, choices).flatMap((talent) => (talent.opens ? withOpened(talent.opens) : [])),
  ];
  return ((data?.talents ?? []) as TalentChoice[]).flatMap(withOpened);
}

function talentLine(choice: TalentChoice, picks: StatblockReadRequest['choices'], host: HostApiV1) {
  const picked = pickedOf(choice, picks);
  const names = picked.map((talent) => `${host.localize(talent.label)} (${host.localize(talent.description)})`);
  const open = choice.count - picked.length;
  if (open > 0) {
    names.push(host.localize({ en: `${open} still open`, de: `noch ${open} offen` }));
  }
  return `**${host.localize(choice.label)}:** ${names.join(', ')}`;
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
        initiative: character.values.dex ?? 0,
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

  validateStep({ workflow, step, character }, host) {
    if (workflow === 'rest') {
      return step === 'length' && !character.choices['rest#length']
        ? [
            {
              code: 'missing',
              choice: 'rest#length',
              message: host.localize({ en: 'Choose how long you rest.', de: 'Wähle, wie lange du rastest.' }),
            },
          ]
        : [];
    }
    return step === 'body' ? bodyIssues(character, host) : step === 'rolls' ? rollIssues(character, host) : [];
  },

  statblockChoices(request) {
    return talentChoices(request).map(({ id, label, count, options }) => ({
      id,
      type: 'pick' as const,
      label,
      count,
      options: options.map((talent) => ({ id: talent.id, label: talent.label, description: talent.description })),
    }));
  },

  readStatblock(request, host) {
    const { description, data = {}, choices } = request;
    const talents = talentChoices(request);
    const values: Record<string, number> = integers(data, bonusKeys);
    for (const talent of talents.flatMap((choice) => pickedOf(choice, choices))) {
      for (const [key, bonus] of Object.entries(talent.adds ?? {})) {
        values[key] = (values[key] ?? 0) + bonus;
      }
    }
    const scores = Object.entries(integers(values, attributes)).map(([key, score]) => [key, { score }]);
    const traits = [description, ...talents.map((choice) => talentLine(choice, choices, host))]
      .filter(Boolean)
      .join('\n\n');
    return {
      ...integers(values, ['hp', 'armour']),
      attributes: Object.fromEntries(scores) as StatblockScores,
      ...(typeof data.attacks === 'string' ? { attacks: data.attacks } : {}),
      ...(traits ? { traits } : {}),
    };
  },

  describeStatblock({ data }, host) {
    const label = host.localize({ en: 'Hit protection', de: 'Trefferschutz' });
    const scores = (data.attributes ?? {}) as StatblockScores;
    const text = (key: keyof StatblockData) => (typeof data[key] === 'string' ? data[key] : '');
    const facts = [
      { label, value: String(data.hp ?? '') },
      { label: host.localize({ en: 'Armour', de: 'Rüstung' }), value: String(data.armour ?? '') },
      { label: host.localize({ en: 'Attacks', de: 'Angriffe' }), value: text('attacks') },
      { label: host.localize({ en: 'Wants', de: 'Will' }), value: text('wants') },
    ];
    return {
      summary: `${label} ${data.hp === undefined ? 0 : String(data.hp)}`,
      facts: facts.filter((fact) => fact.value !== ''),
      scores: attributes.flatMap((id) => {
        const score = scores[id]?.score;
        return score === undefined ? [] : [{ id, label: id.toUpperCase(), score }];
      }),
      sections: text('traits') ? [{ id: 'traits', text: text('traits') }] : [],
      values: {
        initiative: scores.dex?.score ?? 0,
        ...(typeof data.hp === 'number' ? { hitProtection: data.hp } : {}),
      },
    };
  },
});
