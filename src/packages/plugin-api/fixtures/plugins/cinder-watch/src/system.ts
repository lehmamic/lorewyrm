import {
  type ActionMark,
  type CharacterDraft,
  type ChoiceSelection,
  type ChoiceState,
  type CraftingHelpers,
  type CraftingPrice,
  type CraftingRecipe,
  type CraftingRecipes,
  type CraftingRequest,
  definePlugin,
  type DerivedStats,
  type Entry,
  type HostApiV1,
  type Inventory,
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
  range?: LocalizedText;
  twoHandedDie?: string;
  mark?: ActionMark;
};

type Tool = { entry: Entry; data: ToolData; slug: string; isDrilled: boolean };

type Bond = { drilled?: string; bondedTo?: string };

type Need = { drilled: string } | { level: number };

type Craft = {
  days: number;
  cost: CraftingPrice;
  quantity?: number;
  requires?: Need[];
  helpers?: { pace: CraftingHelpers['pace']; note?: LocalizedText };
  note?: LocalizedText;
};

type ItemData = { slot?: string; cover?: number; givesAction?: boolean; bond?: Bond; craft?: Craft };

const equippableTypes = ['wear', 'gear'];

const startingEquipment: Inventory = {
  'wear-brass-cap-1': { entry: 'cinder-watch:wear:brass-cap', quantity: 2, equipped: true },
  'wear-oilskin-coat-1': { entry: 'cinder-watch:wear:oilskin-coat', quantity: 1 },
  'wear-soot-coat-1': { entry: 'cinder-watch:wear:soot-coat', quantity: 1 },
  'gear-hand-bell-1': { entry: 'cinder-watch:gear:hand-bell', quantity: 2 },
  'gear-iron-wedge-1': { entry: 'cinder-watch:gear:iron-wedge', quantity: 6, equipped: true },
  'supply-tar-rope-1': { entry: 'cinder-watch:supply:tar-rope', quantity: 3 },
};

function inventoryOf(character: CharacterDraft, host: HostApiV1): Inventory | undefined {
  const isWarden = character.entries.some(({ id }) => id.startsWith('cinder-watch:calling:'));
  const inventory = character.play?.inventory ?? (isWarden ? startingEquipment : undefined);
  const takenSlots = new Set<string>();
  return (
    inventory &&
    Object.fromEntries(
      Object.entries(inventory).map(([id, item]) => {
        const entry = 'entry' in item ? host.entries.get<Entry>(item.entry) : null;
        if (!('entry' in item) || !entry || !equippableTypes.includes(entry.type)) {
          return [id, item];
        }
        const { slot } = entry.data as ItemData;
        const equipped = item.equipped === true && !(slot && takenSlots.has(slot));
        if (equipped && slot) {
          takenSlots.add(slot);
        }
        return [id, { ...item, equipped, ...(slot ? { slot } : {}) }];
      }),
    )
  );
}

function isBondedTo(inventory: Inventory, entry: string): boolean {
  return Object.values(inventory).some(
    (item) => 'entry' in item && item.entry === entry && item.states?.bonded === true,
  );
}

function bondLock(
  bond: Bond,
  inventory: Inventory,
  drilled: readonly string[],
  host: HostApiV1,
): LocalizedText | undefined {
  const { drilled: tool, bondedTo } = bond;
  if ((!tool && !bondedTo) || (tool && drilled.includes(tool)) || (bondedTo && isBondedTo(inventory, bondedTo))) {
    return undefined;
  }
  const name = (id: string) => host.entries.get<Entry>(id)!.name;
  const needs = (locale: 'en' | 'de') =>
    [
      tool && (locale === 'en' ? `the drilled ${name(tool).en}` : `${name(tool).de} eingeübt`),
      bondedTo && (locale === 'en' ? `a bond to the ${name(bondedTo).en}` : `eine Bindung mit: ${name(bondedTo).de}`),
    ]
      .filter(Boolean)
      .join(locale === 'en' ? ' or ' : ' oder ');
  return { en: `Needs ${needs('en')}.`, de: `Braucht: ${needs('de')}.` };
}

function withStates(inventory: Inventory, drilled: readonly string[], host: HostApiV1): Inventory {
  return Object.fromEntries(
    Object.entries(inventory).map(([id, item]) => {
      if (!('entry' in item)) {
        return [id, item];
      }
      const { states, stateLocks: _, ...rest } = item;
      const bond = (host.entries.get<Entry>(item.entry)?.data as ItemData | undefined)?.bond;
      if (!bond) {
        return [id, rest];
      }
      const lock = bondLock(bond, inventory, drilled, host);
      return [
        id,
        { ...rest, states: { bonded: states?.bonded === true }, ...(lock ? { stateLocks: { bonded: lock } } : {}) },
      ];
    }),
  );
}

function equippedEntries(inventory: Inventory, host: HostApiV1): Entry[] {
  const ids = Object.values(inventory).flatMap((item) => ('entry' in item && item.equipped ? [item.entry] : []));
  return [...new Set(ids)].flatMap((id) => host.entries.get<Entry>(id) ?? []);
}

function itemAction(entry: Entry): SheetAction {
  return {
    id: `use-${entry.id.split(':')[2]!}`,
    label: entry.name,
    group: 'action',
    description: entry.description,
    entry: entry.id,
  };
}

const emberRing = 'cinder-watch:wear:ember-ring';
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

// The tools are chosen at the calling, so two uses and the second wind name them in a note.
function drillNote(drilled: readonly string[], host: HostApiV1): LocalizedText {
  const links = (locale: 'en' | 'de') =>
    drilled.map((id) => `[${host.entries.get<Entry>(id)!.name[locale]}](entry:${id})`).join(', ');
  return drilled.length > 0
    ? { en: `Chosen: ${links('en')}.`, de: `Gewählt: ${links('de')}.` }
    : { en: 'Nothing chosen yet.', de: 'Noch nichts gewählt.' };
}

const kindled: ActionMark[] = [
  { label: { en: 'Hooked', de: 'Widerhaken' }, entry: 'cinder-watch:trait:hooked' },
  { label: { en: 'Two-handed', de: 'Zweihandführung' }, entry: 'cinder-watch:trait:two-handed' },
  { label: { en: 'Alarm call', de: 'Alarmruf' }, entry: 'cinder-watch:trait:alarm' },
  { label: { en: 'Fire hook', de: 'Feuerhaken' }, entry: 'cinder-watch:tool:fire-hook' },
  { label: { en: 'Ember sling', de: 'Glutschleuder' }, entry: 'cinder-watch:tool:sling' },
  { label: { en: 'Roof hatchet', de: 'Dachbeil' }, entry: 'cinder-watch:tool:hatchet' },
];

const groups: NonNullable<DerivedStats['groups']> = [
  { id: 'post', label: { en: 'At your post', de: 'Auf dem Posten' } },
  { id: 'honours', label: { en: 'Honours', de: 'Ehrungen' } },
  { id: 'craft', label: { en: 'Craft', de: 'Handwerk' } },
];

function watchEntries(character: CharacterDraft, host: HostApiV1): NonNullable<DerivedStats['entries']> {
  return traceEntries(character, (id) => host.entries.get<Entry>(id)).map(({ id, entry, sources }) => {
    const roles = sources.flatMap(({ role }) => role ?? []);
    const group = entry?.type === 'feature' ? (entry.data as { group?: string } | undefined)?.group : undefined;
    return { id, ...(roles.length === sources.length ? { roles } : {}), ...(group ? { group } : {}) };
  });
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
    ...(data.range ? { range: data.range } : {}),
    ...(data.mark ? { marks: [data.mark] } : {}),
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
      id: 'ash-sweep',
      label: { en: 'Ash sweep', de: 'Aschenschwung' },
      group: 'action',
      properties: { en: 'Reach 2 m, two hands', de: 'Reichweite 2 m, beidhändig' },
      description: {
        en: 'A burning broom swung low. The ash it throws up stings the eyes.',
        de: 'Ein brennender Besen, tief geschwungen. Die Asche, die er aufwirbelt, brennt in den Augen.',
      },
      rolls: ['ash-sweep', 'ash-sweep-cloud'],
    },
    {
      id: 'keep-low',
      label: { en: 'Keep low', de: 'Geduckt bleiben' },
      group: 'action',
      general: true,
      description: {
        en: 'You move under the smoke. Nobody sees you until you stand up.',
        de: 'Du bewegst dich unter dem Rauch. Niemand sieht dich, bis du aufstehst.',
      },
    },
    {
      id: 'raise-alarm',
      label: { en: 'Raise the alarm', de: 'Alarm schlagen' },
      group: 'action',
      general: true,
      description: { en: 'You call the watch to you.', de: 'Du rufst die Wacht zu dir.' },
      entry: 'cinder-watch:trait:alarm',
    },
    {
      id: 'catch-breath',
      label: { en: 'Catch your breath', de: 'Durchatmen' },
      group: 'action',
      general: true,
      description: { en: 'You step out of the smoke for a moment.', de: 'Du trittst kurz aus dem Rauch.' },
      resource: 'breath',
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
      entry: 'cinder-watch:feature:whistle-code',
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
      marks: kindled,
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
    {
      id: 'signal-flare',
      label: { en: 'Signal flare', de: 'Leuchtzeichen' },
      group: 'bonus-action',
      description: {
        en: 'A red light over the roofs calls the next post.',
        de: 'Ein rotes Licht über den Dächern ruft den nächsten Posten.',
      },
      resource: 'flares',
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
  const twoHanded: RollDescription | undefined = data.twoHandedDie
    ? {
        ...damage,
        id: `${slug}-damage-two-hands`,
        label: host.localize({ en: 'Two hands', de: 'Beidhändig' }),
        alternative: true,
        dice: `${data.twoHandedDie}+${bonus}`,
        text: `${data.twoHandedDie}+${bonus}`,
      }
    : undefined;
  const shared = {
    id: slug,
    entry: entry.id,
    label: host.localize(entry.name),
    ...(data.notes ? { notes: host.localize(data.notes) } : {}),
    damage: twoHanded ? [damage, twoHanded] : [damage],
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
    dice: data.kind === 'throw' ? `2d20kl1+${modifier}` : `1d20+${modifier}`,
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
  const might = statOf(character, 'might');
  const sweep = might + (character.level ?? 1);
  const difficulty = 8 + statOf(character, 'quickness') + (character.level ?? 1);
  const nimble = host.localize({ en: 'Quickness', de: 'Flinkheit' });
  return [
    {
      id: 'ash-sweep',
      type: 'attack',
      label: host.localize({ en: 'Ash sweep', de: 'Aschenschwung' }),
      modifier: sweep,
      dice: `1d20+${sweep}`,
      text: `+${sweep}`,
      damage: [
        {
          id: 'ash-sweep-damage',
          type: 'damage',
          dice: `1d6+${might}`,
          damageType: host.localize(damageTypes.bruise),
          text: `1d6+${might}`,
        },
        {
          id: 'ash-sweep-embers',
          type: 'damage',
          dice: '1d4',
          damageType: host.localize(damageTypes.burn),
          text: '1d4',
        },
      ],
    },
    {
      id: 'ash-sweep-cloud',
      type: 'save',
      label: host.localize({ en: 'Ash sweep', de: 'Aschenschwung' }),
      difficulty,
      stat: nimble,
      onSuccess: 'none',
      text: host.localize({ en: `DC ${difficulty} ${nimble}`, de: `SG ${difficulty} ${nimble}` }),
    },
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

type PickRule = { count: number; isRequired?: boolean; en: string; de: string };

const pickRules: Record<string, PickRule> = {
  calls: { count: 2, en: 'Choose two bell calls.', de: 'Wähle zwei Glockenrufe.' },
  'spare-call': { count: 1, en: 'Choose one spare call.', de: 'Wähle einen Zusatzruf.' },
  oath: { count: 1, en: 'Swear one oath.', de: 'Schwöre einen Eid.' },
  lesson: { count: 1, isRequired: true, en: 'Choose the lesson you teach.', de: 'Wähle die Lektion, die du lehrst.' },
  trade: { count: 1, en: 'Choose one knack.', de: 'Wähle einen Kniff.' },
};

function picksOf(selection: ChoiceSelection | undefined): string[] {
  return [...(selection?.options ?? []), ...(selection?.entries ?? [])];
}

function drillTexts({ character }: StepRequest, key: string, host: HostApiV1): NonNullable<ChoiceState['options']> {
  return Object.fromEntries(
    (character.choices[key]?.entries ?? []).flatMap((id) => {
      const trick = (host.entries.get<Entry>(id)?.data as Partial<ToolData> | undefined)?.trick;
      return trick ? [[id, { description: host.localize(trick) }]] : [];
    }),
  );
}

function swappable({ workflow, character, kept }: StepRequest, host: HostApiV1) {
  return openChoices(character, (id) => host.entries.get<Entry>(id)).filter(
    ({ key, choice }) =>
      kept?.choices[key] && choice.type === 'pick' && choice.changes?.some(({ at }) => at === workflow),
  );
}

function issuesOf(request: StepRequest, host: HostApiV1): StepIssue[] {
  const { step, character } = request;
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
  const miscounted = (key: string, id: string): StepIssue[] => {
    const rule = pickRules[id];
    const selection = character.choices[key];
    return !rule || (!selection && !rule.isRequired) || picksOf(selection).length === rule.count
      ? []
      : [issue('wrong-count', rule.en, rule.de, key)];
  };
  if (step === 'knacks') {
    return swappable(request, host).flatMap(({ key, choice }) => miscounted(key, choice.id));
  }
  if (step === 'drills') {
    const open = openChoices(character, (id) => host.entries.get<Entry>(id));
    const calls = open.filter(({ choice }) => choice.type === 'pick' && choice.list === 'calls');
    const called = calls.flatMap(({ key }) => picksOf(character.choices[key]));
    const repeated =
      new Set(called).size === called.length
        ? []
        : [issue('repeated-call', 'Choose each call only once.', 'Wähle jeden Ruf nur einmal.', calls[0]!.key)];
    return [
      ...repeated,
      ...open.flatMap(({ key, choice }) => {
        if (choice.id === 'drills') {
          const picked = picksOf(character.choices[key]);
          const tools = picked.filter((id) => host.entries.get<Entry>(id)?.type === 'tool');
          return picked.length === 2 && tools.length === 2 && new Set(tools).size === 2
            ? []
            : [issue('wrong-count', 'Drill exactly two tools.', 'Übe genau zwei Werkzeuge ein.', key)];
        }
        return miscounted(key, choice.id);
      }),
    ];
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

function requirementOf(need: Need, character: CharacterDraft, host: HostApiV1) {
  if ('level' in need) {
    return {
      text: host.localize({ en: `At least level ${need.level}`, de: `Mindestens Stufe ${need.level}` }),
      met: (character.level ?? 1) >= need.level,
    };
  }
  const name = host.localize(host.entries.get<Entry>(need.drilled)!.name);
  return {
    text: host.localize({ en: `Drilled: ${name}`, de: `Eingeübt: ${name}` }),
    met: toolsOf(character, host).some(({ entry, isDrilled }) => isDrilled && entry.id === need.drilled),
  };
}

function recipeOf(craft: Craft, character: CharacterDraft, host: HostApiV1): CraftingRecipe {
  const { days, cost, quantity, requires, helpers, note } = craft;
  return {
    ...(requires ? { requirements: requires.map((need) => requirementOf(need, character, host)) } : {}),
    cost,
    days,
    ...(helpers
      ? { helpers: { pace: helpers.pace, ...(helpers.note ? { note: host.localize(helpers.note) } : {}) } }
      : {}),
    ...(quantity ? { quantity } : {}),
    ...(note ? { note: host.localize(note) } : {}),
  };
}

function recipesOf({ character, entries }: CraftingRequest, host: HostApiV1): CraftingRecipes {
  return Object.fromEntries(
    entries.flatMap((id) => {
      const craft = (host.entries.get<Entry>(id)?.data as ItemData | undefined)?.craft;
      return craft ? [[id, recipeOf(craft, character, host)]] : [];
    }),
  );
}

export default definePlugin({
  deriveStats(character, host) {
    const tools = toolsOf(character, host);
    const hasHook = tools.some(({ slug, isDrilled }) => slug === 'fire-hook' && isDrilled);
    const level = character.level ?? 1;
    const notes = character.play?.notes?.slice(0, 20000);
    const own = inventoryOf(character, host);
    const drilled = tools.filter(({ isDrilled }) => isDrilled).map(({ entry }) => entry.id);
    const inventory = own && withStates(own, drilled, host);
    const worn = equippedEntries(inventory ?? {}, host);
    const cover = worn.reduce((sum, { data }) => sum + ((data as ItemData).cover ?? 0), 0);
    const might = statOf(character, 'might');
    const isWarmed = Object.values(inventory ?? {}).some(
      (item) => 'entry' in item && item.entry === emberRing && item.equipped && item.states?.bonded,
    );
    const note = drillNote(drilled, host);
    const itemActions = worn.filter(({ data }) => (data as ItemData).givesAction).map(itemAction);
    return {
      values: {
        level,
        might,
        quickness: statOf(character, 'quickness'),
        guard: 10 + statOf(character, 'quickness') + cover + (isWarmed ? 1 : 0) + (hasHook ? 1 : 0),
        capacity: 40 + 10 * might,
        crowns: character.values.crowns ?? 12,
        bits: character.values.bits ?? 40,
      },
      resources: {
        bonds: { max: 1 + level },
        breath: { max: 3, recharge: 'breather' },
        oil: { max: 1 + level, recharge: 'night' },
        sparks: { max: 12, recharge: 'night', note },
        flares: {
          max: 3,
          recharges: [
            { rest: 'breather', amount: 1 },
            { rest: 'night', amount: 'all' },
          ],
          note,
        },
      },
      ...(inventory ? { inventory } : {}),
      actions: [...tools.map(toolAction), ...watchActions(character), ...itemActions],
      entries: watchEntries(character, host).map((entry) =>
        entry.id === 'cinder-watch:feature:second-wind' ? { ...entry, note } : entry,
      ),
      groups,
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
    if (request.step === 'knacks') {
      return { choices: swappable(request, host) };
    }
    if (request.step !== 'drills') {
      return {};
    }
    const choices = openChoices(request.character, (id) => host.entries.get<Entry>(id));
    const state = drillState(request, host);
    const drills = choices.filter(({ choice }) => choice.id === 'drills');
    return {
      choices,
      states: Object.fromEntries(drills.map(({ key }) => [key, { ...state, options: drillTexts(request, key, host) }])),
    };
  },

  validateStep(request, host) {
    return issuesOf(request, host);
  },

  crafting(request, host) {
    return recipesOf(request, host);
  },
});
