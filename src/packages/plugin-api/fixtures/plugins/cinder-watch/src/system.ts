import {
  type CharacterDraft,
  type ChoiceState,
  definePlugin,
  type Entry,
  type HostApiV1,
  type LocalizedText,
  openChoices,
  type OptionLimit,
  type RollDescription,
  type SheetAction,
  type StepIssue,
  type StepOptions,
  type StepRequest,
  traceEntries,
} from '@lorewyrm/plugin-api';

type ToolData = {
  kind: 'strike' | 'throw' | 'pot';
  die: string;
  damageType: 'bruise' | 'pierce' | 'cut' | 'burn';
  trick: LocalizedText;
  notes?: LocalizedText;
  properties?: LocalizedText;
};

type Tool = { entry: Entry; data: ToolData; slug: string; isDrilled: boolean };

const heirlooms = ['cinder-watch:tool:ash-lance', 'cinder-watch:tool:storm-lantern'];
const oneHanders = ['cinder-watch:tool:sling', 'cinder-watch:tool:hatchet'];

const damageTypes: Record<ToolData['damageType'], LocalizedText> = {
  bruise: { en: 'bludgeoning', de: 'Wucht' },
  pierce: { en: 'piercing', de: 'Stich' },
  cut: { en: 'slashing', de: 'Hieb' },
  burn: { en: 'fire', de: 'Feuer' },
};

function join(first: LocalizedText | undefined, second: LocalizedText): LocalizedText {
  return first ? { en: `${first.en} ${second.en}`, de: `${first.de ?? first.en} ${second.de ?? second.en}` } : second;
}

function toolsOf(character: CharacterDraft, host: HostApiV1): Tool[] {
  return traceEntries(character, (id) => host.entries.get<Entry>(id)).flatMap(({ id, entry, sources }) =>
    entry?.type === 'tool' && entry.data
      ? [
          {
            entry,
            data: entry.data as ToolData,
            slug: id.split(':')[2]!,
            isDrilled: sources.some(({ role }) => role === 'drilled'),
          },
        ]
      : [],
  );
}

function chosen(character: CharacterDraft, key: string): string | undefined {
  return character.choices[key]?.options?.[0];
}

function statOf(character: CharacterDraft, key: 'might' | 'quickness'): number {
  return character.values[key] ?? (key === 'might' ? 2 : 1);
}

function toolAction({ entry, data, slug, isDrilled }: Tool): SheetAction {
  return {
    id: `use-${slug}`,
    label: entry.name,
    group: 'action',
    ...(data.properties ? { properties: data.properties } : {}),
    description: isDrilled ? join(entry.description, data.trick) : entry.description,
    rolls: [slug],
    ...(data.kind === 'pot' ? { resource: 'oil' } : {}),
    entry: entry.id,
  };
}

function watchActions(character: CharacterDraft): SheetAction[] {
  const isSteady = chosen(character, 'create#watchword') === 'steady';
  return [
    {
      id: 'keep-low',
      label: { en: 'Keep low', de: 'Geduckt bleiben' },
      group: 'action',
      description: {
        en: 'You move under the smoke. Nobody sees you until you stand up.',
        de: 'Du bewegst dich unter dem Rauch. Niemand sieht dich, bis du aufstehst.',
      },
    },
    {
      id: 'whistle',
      label: { en: 'Whistle code', de: 'Pfeifzeichen' },
      group: 'bonus-action',
      properties: { en: 'Heard 90 m far', de: '90 m weit hörbar' },
      description: {
        en: 'Three short notes tell the watch where the fire is.',
        de: 'Drei kurze Töne sagen der Wacht, wo es brennt.',
      },
      resource: 'breath',
    },
    {
      id: 'rally',
      label: { en: 'Rally', de: 'Zuruf' },
      group: 'bonus-action',
      description: isSteady
        ? { en: 'You steady two allies with a calm word.', de: 'Du beruhigst zwei Verbündete mit einem Wort.' }
        : { en: 'You steady one ally with a calm word.', de: 'Du beruhigst eine verbündete Person mit einem Wort.' },
      resource: 'breath',
    },
    {
      id: 'riposte',
      label: { en: 'Riposte', de: 'Gegenstoss' },
      group: 'reaction',
      description: {
        en: 'When a foe misses you, you strike back at once.',
        de: 'Verfehlt dich jemand, schlägst du sofort zurück.',
      },
      rolls: ['riposte'],
    },
    {
      id: 'kindle',
      label: { en: 'Kindle', de: 'Anfachen' },
      group: 'reaction',
      description: {
        en: 'Spend a spark to light a wick, however wet it is.',
        de: 'Gib einen Funken aus, um einen Docht zu entzünden, so nass er auch ist.',
      },
      resource: 'sparks',
    },
    {
      id: 'read-smoke',
      label: { en: 'Read the smoke', de: 'Rauch lesen' },
      description: {
        en: 'Its colour tells you what burns and how long the floor will hold.',
        de: 'Seine Farbe verrät, was brennt und wie lange der Boden hält.',
      },
      rolls: ['read-smoke'],
    },
    {
      id: 'old-bell',
      label: { en: 'Old bell song', de: 'Altes Glockenlied' },
      group: 'song',
      description: {
        en: 'Nobody remembers what it was for.',
        de: 'Niemand weiss mehr, wozu es gut war.',
      },
      rolls: ['forgotten'],
      resource: 'forgotten',
    },
  ];
}

function toolRoll(tool: Tool, character: CharacterDraft, host: HostApiV1): RollDescription {
  const { entry, data, slug, isDrilled } = tool;
  const stat = data.kind === 'strike' ? 'might' : 'quickness';
  const bonus = statOf(character, stat) + (isDrilled ? 1 : 0);
  const modifier = bonus + (character.level ?? 1);
  const dice = `${data.die}+${bonus}`;
  const damage: RollDescription = {
    id: `${slug}-damage`,
    type: 'damage',
    entry: entry.id,
    dice,
    damageType: host.localize(damageTypes[data.damageType]),
    text: dice,
  };
  const shared = {
    id: slug,
    entry: entry.id,
    label: host.localize(entry.name),
    ...(data.notes ? { notes: host.localize(data.notes) } : {}),
    damage: [damage],
  };
  if (data.kind === 'pot') {
    const difficulty = 10 + modifier;
    const nimble = host.localize({ en: 'Quickness', de: 'Flinkheit' });
    return {
      ...shared,
      type: 'save',
      difficulty,
      stat: nimble,
      onSuccess: 'half',
      text: host.localize({ en: `DC ${difficulty} ${nimble}`, de: `SG ${difficulty} ${nimble}` }),
    };
  }
  return {
    ...shared,
    type: 'attack',
    dice: `1d20+${modifier}`,
    modifier,
    text: `+${modifier}`,
    ...(data.kind === 'throw'
      ? {
          circumstance: {
            tone: 'unfavorable' as const,
            label: host.localize({ en: 'Disadvantage', de: 'Nachteil' }),
            short: host.localize({ en: 'Dis', de: 'Nt' }),
            reason: host.localize({
              en: 'The smoke hides your mark.',
              de: 'Der Rauch verdeckt dein Ziel.',
            }),
          },
        }
      : {}),
  };
}

function watchRolls(character: CharacterDraft, host: HostApiV1): RollDescription[] {
  const modifier = statOf(character, 'quickness') + (chosen(character, 'create#watchword') === 'keen' ? 2 : 0);
  return [
    {
      id: 'riposte',
      type: 'attack',
      label: host.localize({ en: 'Riposte', de: 'Gegenstoss' }),
      modifier: 0,
      dice: '1d20',
      text: '+0',
      circumstance: {
        tone: 'impossible',
        label: host.localize({ en: 'Impossible', de: 'Unmöglich' }),
        short: host.localize({ en: 'No', de: 'Nein' }),
        reason: host.localize({
          en: 'Nobody has attacked you this round.',
          de: 'Niemand hat dich in dieser Runde angegriffen.',
        }),
      },
    },
    {
      id: 'read-smoke',
      type: 'check',
      label: host.localize({ en: 'Read the smoke', de: 'Rauch lesen' }),
      modifier,
      dice: `1d20+${modifier}`,
      text: `+${modifier}`,
    },
  ];
}

function drillState({ ruleOptions }: StepRequest, host: HostApiV1): ChoiceState {
  const permission: OptionLimit[] = ruleOptions?.heirlooms
    ? []
    : [
        {
          options: heirlooms,
          max: 0,
          sparesKept: true,
          reason: host.localize({
            en: 'Heirlooms need the permission of the game master.',
            de: 'Erbstücke brauchen die Erlaubnis der Spielleitung.',
          }),
        },
      ];
  return {
    limits: [
      ...permission,
      {
        options: oneHanders,
        max: 1,
        reason: host.localize({
          en: 'Sling and hatchet share a belt loop: drill only one of them.',
          de: 'Schleuder und Beil teilen sich eine Gürtelschlaufe: Übe nur eines davon ein.',
        }),
      },
    ],
  };
}

function issuesOf({ step, character }: StepRequest, host: HostApiV1): StepIssue[] {
  const issue = (code: string, en: string, de: string, choice?: string): StepIssue => ({
    code,
    message: host.localize({ en, de }),
    ...(choice ? { choice } : {}),
  });
  if (step === 'calling') {
    return character.entries.some(({ id }) => id.startsWith('cinder-watch:calling:'))
      ? []
      : [issue('missing-entry', 'Choose a calling.', 'Wähle eine Berufung.')];
  }
  if (step === 'drills') {
    return openChoices(character, (id) => host.entries.get<Entry>(id)).flatMap(({ key }) => {
      const picked = character.choices[key]?.entries ?? [];
      const tools = picked.filter((id) => host.entries.get<Entry>(id)?.type === 'tool');
      return picked.length === 2 && tools.length === 2 && new Set(tools).size === 2
        ? []
        : [issue('wrong-count', 'Drill exactly two tools.', 'Übe genau zwei Werkzeuge ein.', key)];
    });
  }
  if (step === 'habits') {
    const rules = [
      {
        key: 'create#watchword',
        options: ['steady', 'keen'],
        min: 1,
        en: 'Choose one watchword.',
        de: 'Wähle eine Losung.',
      },
      {
        key: 'create#home',
        options: ['tower', 'ditch'],
        min: 1,
        en: 'Choose one home post.',
        de: 'Wähle einen Stammposten.',
      },
      {
        key: 'create#motto',
        options: ['last-out', 'first-up'],
        min: 0,
        en: 'Choose at most one motto.',
        de: 'Wähle höchstens einen Wahlspruch.',
      },
    ];
    return rules.flatMap(({ key, options, min, en, de }) => {
      const picked = character.choices[key]?.options ?? [];
      return picked.length >= min && picked.length <= 1 && picked.every((id) => options.includes(id))
        ? []
        : [issue('wrong-count', en, de, key)];
    });
  }
  return [];
}

export default definePlugin({
  deriveStats(character, host) {
    const tools = toolsOf(character, host);
    const hasHook = tools.some(({ slug, isDrilled }) => slug === 'fire-hook' && isDrilled);
    const level = character.level ?? 1;
    const notes = character.play?.notes?.slice(0, 20000);
    return {
      values: {
        level,
        might: statOf(character, 'might'),
        quickness: statOf(character, 'quickness'),
        guard: 10 + statOf(character, 'quickness') + (hasHook ? 1 : 0),
      },
      resources: {
        breath: { max: 3, recharge: 'breather' },
        oil: { max: 1 + level, recharge: 'night' },
        sparks: { max: 12, recharge: 'night' },
      },
      actions: [...tools.map(toolAction), ...watchActions(character)],
      ...(notes ? { texts: { notes: { en: notes, de: notes } } } : {}),
    };
  },

  describeRolls({ character, rolls }, host) {
    return rolls || !character
      ? []
      : [...toolsOf(character, host).map((tool) => toolRoll(tool, character, host)), ...watchRolls(character, host)];
  },

  resolveRoll({ roll }, host) {
    if (roll.type !== 'check') {
      throw new Error(`Unknown roll type ${roll.type}`);
    }
    const rolled = host.dice.roll(roll.dice ?? '1d20');
    return {
      type: 'check',
      total: rolled.total,
      dice: rolled.dice,
      outcome: rolled.total >= (roll.difficulty ?? 10) ? 'success' : 'failure',
    };
  },

  options(request, host): StepOptions {
    if (request.step !== 'drills') {
      return {};
    }
    const choices = openChoices(request.character, (id) => host.entries.get<Entry>(id));
    const state = drillState(request, host);
    return { choices, states: Object.fromEntries(choices.map(({ key }) => [key, state])) };
  },

  validateStep(request, host) {
    return issuesOf(request, host);
  },
});
