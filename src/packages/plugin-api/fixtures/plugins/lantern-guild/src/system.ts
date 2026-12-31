import {
  type CharacterDraft,
  type ChoiceState,
  definePlugin,
  type Entry,
  type HostApiV1,
  type OpenChoice,
  openChoices,
  pickedIds,
  type RollCircumstance,
  type RollDescription,
  type StepOptions,
} from '@lorewyrm/plugin-api';

const warden = 'lantern-guild:path:warden';

const choicesByStep: Partial<Record<string, string[]>> = {
  lantern: ['lantern-colour', 'talents', 'crafts', 'veteran-talent'],
  training: ['gifts', 'fate', 'omen', 'drill'],
  promotion: ['veteran-talent'],
};

type Context = { character: CharacterDraft; host: HostApiV1; open: OpenChoice[] };

function say(host: HostApiV1, en: string, de: string): string {
  return host.localize({ en, de });
}

function levelOf(character: CharacterDraft): number {
  return character.level ?? 1;
}

function pathOf(character: CharacterDraft): string | undefined {
  return character.entries.find(({ id }) => id.startsWith('lantern-guild:path:'))?.id;
}

function picked(character: CharacterDraft, choice: string): string[] {
  return pickedIds(character.choices[`${warden}#${choice}`]);
}

function nameOf(id: string, host: HostApiV1): string {
  const entry = host.entries.get<Entry>(id);
  if (!entry) {
    throw new Error(`Unknown entry ${id}`);
  }
  return host.localize(entry.name);
}

function lanternColour({ host }: Context): ChoiceState {
  const warm = { order: 1, label: say(host, 'Warm light', 'Warmes Licht') };
  const cold = { order: 2, label: say(host, 'Cold light', 'Kaltes Licht') };
  return {
    options: {
      amber: { group: warm },
      blue: { group: cold },
      green: {
        group: cold,
        confirm: {
          title: say(host, 'Burn the green flame?', 'Die grüne Flamme entzünden?'),
          description: say(
            host,
            'Some taverns refuse a green lantern at the door.',
            'Manche Schenken weisen eine grüne Laterne an der Tür ab.',
          ),
        },
      },
      violet: { group: cold },
    },
    limits: [
      {
        options: ['violet'],
        max: 0,
        reason: say(
          host,
          'Violet glass is reserved for the guild master.',
          'Violettes Glas ist der Gildenmeisterin vorbehalten.',
        ),
      },
    ],
  };
}

function talents({ character, host }: Context): ChoiceState {
  const level = levelOf(character);
  const common = { order: 1, label: say(host, 'Common talents', 'Gewöhnliche Talente') };
  const rare = { order: 2, label: say(host, 'Rare talents', 'Seltene Talente') };
  const silentWatch = picked(character, 'lantern-colour').includes('blue')
    ? [
        {
          options: ['bellringing'],
          max: 0,
          reason: say(
            host,
            'A blue lantern keeps the silent watch and rings no bells.',
            'Eine blaue Laterne hält die stille Wacht und läutet keine Glocken.',
          ),
        },
      ]
    : [];
  return {
    description: say(
      host,
      `From your path. Pick up to three talents. Rare talents you may learn at level ${level}: ${level}.`,
      `Von deinem Weg. Wähle bis zu drei Talente. Seltene Talente, die du auf Stufe ${level} lernen darfst: ${level}.`,
    ),
    options: {
      climbing: { group: common },
      whistling: { group: common },
      bellringing: { group: common },
      nightwalk: {
        group: rare,
        confirm: {
          title: say(host, 'Walk without a flame?', 'Ohne Flamme gehen?'),
          description: say(
            host,
            'The guild does not search for nightwalkers who get lost.',
            'Die Gilde sucht nicht nach Nachtwandelnden, die sich verirren.',
          ),
        },
      },
      'ember-tongue': { group: rare },
      'soot-step': { group: rare },
    },
    limits: [
      {
        options: ['nightwalk', 'ember-tongue', 'soot-step'],
        max: level,
        reason: say(
          host,
          `At level ${level} the number of rare talents you can learn is ${level}.`,
          `Auf Stufe ${level} ist die Zahl der seltenen Talente, die du lernen kannst, ${level}.`,
        ),
      },
      ...silentWatch,
    ],
    owned: [
      {
        id: 'lamp-care',
        label: say(host, 'Lamp care', 'Lampenpflege'),
        origin: nameOf(warden, host),
        description: say(host, 'Every warden learns it first.', 'Jede Wache lernt sie zuerst.'),
      },
    ],
  };
}

function crafts({ host }: Context): ChoiceState {
  const hands = { order: 1, label: say(host, 'Handwork', 'Handarbeit') };
  const head = { order: 2, label: say(host, 'Headwork', 'Kopfarbeit') };
  return {
    options: {
      'lantern-guild:craft:lockwork': {
        group: hands,
        description: say(host, 'Open what was locked.', 'Öffnen, was verschlossen war.'),
        confirm: {
          title: say(host, 'Learn lockwork?', 'Schlosserei lernen?'),
          description: say(
            host,
            'The city watch keeps a list of everyone who can.',
            'Die Stadtwache führt eine Liste aller, die das können.',
          ),
        },
      },
      'lantern-guild:craft:glassblowing': {
        group: hands,
        description: say(host, 'Make your own lantern glass.', 'Eigenes Laternenglas herstellen.'),
      },
      'lantern-guild:craft:maps': {
        group: head,
        description: say(host, 'Draw lanes before they change.', 'Gassen zeichnen, bevor sie sich ändern.'),
      },
      'lantern-guild:craft:herbs': {
        group: head,
        description: say(host, 'Know what smoke heals.', 'Wissen, welcher Rauch heilt.'),
      },
    },
    limits: [
      {
        options: ['lantern-guild:craft:herbs'],
        max: 0,
        reason: say(host, 'The herb loft is closed this winter.', 'Der Kräuterboden ist diesen Winter geschlossen.'),
      },
    ],
    owned: [
      {
        id: 'lantern-guild:craft:wick-trimming',
        label: nameOf('lantern-guild:craft:wick-trimming', host),
        origin: nameOf(warden, host),
        description: say(host, 'You learned it on your first night.', 'Du hast es in deiner ersten Nacht gelernt.'),
      },
      {
        id: 'street-cant',
        label: say(host, 'Street cant', 'Gassensprache'),
        origin: say(host, 'Everyone in the guild', 'Alle in der Gilde'),
      },
    ],
  };
}

function gifts({ host }: Context): ChoiceState {
  const body = { order: 1, label: say(host, 'Body', 'Körper') };
  const mind = { order: 2, label: say(host, 'Mind', 'Geist') };
  return {
    description: say(
      host,
      'From your path. Give +2 to one gift and +1 to another.',
      'Von deinem Weg. Gib einer Gabe +2 und einer anderen +1.',
    ),
    options: {
      nerve: {
        group: body,
        description: say(host, 'Stand still when the flame gutters.', 'Stillstehen, wenn die Flamme flackert.'),
        confirm: {
          title: say(host, 'Train your nerve?', 'Deine Nerven stählen?'),
          description: say(host, 'The training takes place on the harbour tower.', 'Geübt wird auf dem Hafenturm.'),
        },
      },
      wit: { group: mind, description: say(host, 'Notice what is missing.', 'Bemerken, was fehlt.') },
      voice: { group: mind, description: say(host, 'Call the hours.', 'Die Stunden ausrufen.') },
    },
    limits: [
      {
        options: ['voice'],
        max: 0,
        reason: say(host, 'Your voice is still hoarse from the oath.', 'Deine Stimme ist noch heiser vom Eid.'),
      },
    ],
  };
}

function fate({ host }: Context): ChoiceState {
  const toughness = { order: 1, label: say(host, 'Endurance', 'Ausdauer') };
  const fortune = { order: 2, label: say(host, 'Fortune', 'Fortuna') };
  return {
    options: {
      grit: { group: toughness, description: say(host, 'Last until dawn.', 'Bis zum Morgen durchhalten.') },
      luck: { group: fortune, description: say(host, 'The wind turns your way.', 'Der Wind dreht für dich.') },
      charm: { group: fortune, description: say(host, 'Doors open for you.', 'Türen öffnen sich für dich.') },
    },
    limits: [
      {
        options: ['grit', 'luck', 'charm'],
        max: 2,
        reason: say(
          host,
          'Fate favours you in two things at most.',
          'Das Schicksal begünstigt dich in höchstens zwei Dingen.',
        ),
      },
    ],
  };
}

function omen({ host }: Context): ChoiceState {
  const night = { order: 1, label: say(host, 'Signs of the night', 'Zeichen der Nacht') };
  const street = { order: 2, label: say(host, 'Signs of the street', 'Zeichen der Gasse') };
  return {
    description: say(
      host,
      'From your first round. Roll, or pick the sign you saw.',
      'Aus deiner ersten Runde. Würfle oder wähle das Zeichen, das du gesehen hast.',
    ),
    options: {
      owl: { group: night },
      moth: { group: night },
      rat: {
        group: street,
        confirm: { title: say(host, 'Follow the rat?', 'Der Ratte folgen?') },
      },
      comet: { group: street },
    },
    limits: [
      {
        options: ['comet'],
        max: 0,
        reason: say(
          host,
          'The guild struck the comet from its records.',
          'Die Gilde hat den Kometen aus ihren Büchern gestrichen.',
        ),
      },
    ],
    owned: [
      {
        id: 'first-spark',
        label: say(host, 'First spark', 'Erster Funke'),
        origin: say(host, 'Your oath', 'Dein Eid'),
      },
    ],
  };
}

function drill({ character, host }: Context): ChoiceState {
  const tools = { order: 1, label: say(host, 'Tools', 'Werkzeug') };
  const watch = { order: 2, label: say(host, 'Watch', 'Wacht') };
  const most = levelOf(character) + 1;
  return {
    options: {
      lamp: { group: tools, description: say(host, 'Light it in any weather.', 'Bei jedem Wetter anzünden.') },
      rope: { group: tools, description: say(host, 'Knots that hold.', 'Knoten, die halten.') },
      song: {
        group: watch,
        description: say(host, 'The old verses of the watch.', 'Die alten Verse der Wacht.'),
        confirm: { title: say(host, 'Sing in front of the guild?', 'Vor der Gilde singen?') },
      },
    },
    limits: [
      {
        options: ['lamp', 'rope', 'song'],
        max: most,
        reason: say(
          host,
          `At level ${levelOf(character)} you can drill at most ${most} things.`,
          `Auf Stufe ${levelOf(character)} kannst du höchstens ${most} Dinge üben.`,
        ),
      },
    ],
  };
}

function veteranTalent({ character, host, open }: Context): ChoiceState {
  const watch = { order: 1, label: say(host, 'On watch', 'Auf Wacht') };
  const roofs = { order: 2, label: say(host, 'On the roofs', 'Auf den Dächern') };
  const choice = open.find(({ key }) => key === `${warden}#talents`)?.choice;
  const learned = picked(character, 'talents');
  const known = (choice?.type === 'pick' ? (choice.options ?? []) : []).filter(({ id }) => learned.includes(id));
  const climbsFirst = learned.includes('climbing')
    ? []
    : [
        {
          options: ['rooftop-run'],
          max: 0,
          reason: say(
            host,
            'Learn climbing before you run the rooftops.',
            'Lerne Klettern, bevor du über die Dächer läufst.',
          ),
        },
      ];
  return {
    description: say(
      host,
      'From your promotion to level 2. Pick one or two, what you learned before stays.',
      'Von deiner Beförderung auf Stufe 2. Wähle ein oder zwei, das früher Gelernte bleibt.',
    ),
    options: {
      beacon: {
        group: watch,
        confirm: {
          title: say(host, 'Light the beacon?', 'Das Leuchtfeuer entzünden?'),
          description: say(host, 'The whole city will see it.', 'Die ganze Stadt wird es sehen.'),
        },
      },
      'long-watch': { group: watch },
      'rooftop-run': { group: roofs },
    },
    limits: [
      {
        options: ['beacon', 'long-watch'],
        max: levelOf(character) - 1,
        reason: say(
          host,
          'A new veteran takes on only one duty of the watch.',
          'Neu Beförderte übernehmen nur eine Pflicht der Wacht.',
        ),
      },
      ...climbsFirst,
    ],
    owned: known.map(({ id, label, description }) => ({
      id,
      label: host.localize(label ?? { en: id }),
      origin: say(host, 'Chosen when you joined', 'Beim Beitritt gewählt'),
      ...(description ? { description: host.localize(description) } : {}),
    })),
  };
}

const choiceStates: Partial<Record<string, (context: Context) => ChoiceState>> = {
  'lantern-colour': lanternColour,
  talents,
  crafts,
  gifts,
  fate,
  omen,
  drill,
  'veteran-talent': veteranTalent,
};

function pathOffer({ host }: Context): ChoiceState {
  const streets = { order: 1, label: say(host, 'In the lanes', 'In den Gassen') };
  const workshop = { order: 2, label: say(host, 'Under the roof', 'Unter dem Dach') };
  return {
    description: say(
      host,
      'Your path decides what the guild teaches you. Pick one.',
      'Dein Weg entscheidet, was dich die Gilde lehrt. Wähle einen.',
    ),
    options: {
      [warden]: {
        group: streets,
        description: say(host, 'Keeps the lanes lit and safe.', 'Hält die Gassen hell und sicher.'),
        confirm: {
          title: say(host, "Swear the warden's oath?", 'Den Eid der Wache schwören?'),
          description: say(host, 'An oath of the watch holds for a year.', 'Ein Eid der Wacht gilt ein Jahr.'),
        },
      },
      'lantern-guild:path:tinker': {
        group: workshop,
        description: say(host, 'Mends what the night breaks.', 'Flickt, was die Nacht zerbricht.'),
      },
      'lantern-guild:path:seer': {
        group: workshop,
        description: say(host, 'Reads the smoke.', 'Liest den Rauch.'),
      },
    },
    limits: [
      {
        options: ['lantern-guild:path:seer'],
        max: 0,
        reason: say(
          host,
          'The guild takes no new seers this year.',
          'Die Gilde nimmt dieses Jahr niemanden in die Seherschaft auf.',
        ),
      },
    ],
    owned: [
      {
        id: 'apprentice-badge',
        label: say(host, "Apprentice's badge", 'Lehrabzeichen'),
        origin: say(host, 'Everyone who joins', 'Alle, die beitreten'),
        description: say(host, 'Opens the guild hall.', 'Öffnet die Gildenhalle.'),
      },
    ],
  };
}

function gearOffer({ character, host }: Context): ChoiceState {
  const light = { order: 1, label: say(host, 'Light', 'Licht') };
  const heights = { order: 2, label: say(host, 'Heights', 'Höhen') };
  const sight = { order: 3, label: say(host, 'Sight', 'Sicht') };
  const most = levelOf(character) + 1;
  const climbsFirst = picked(character, 'talents').includes('climbing')
    ? []
    : [
        {
          options: ['lantern-guild:gear:grapnel'],
          max: 0,
          reason: say(host, 'A grapnel needs the talent Climbing.', 'Ein Wurfanker braucht das Talent Klettern.'),
        },
      ];
  const tinderbox =
    pathOf(character) === warden
      ? [
          {
            id: 'lantern-guild:gear:tinderbox',
            label: nameOf('lantern-guild:gear:tinderbox', host),
            origin: nameOf(warden, host),
            description: say(host, 'Comes with your path.', 'Gehört zu deinem Weg.'),
            // A second one is fine, so the store offers it again.
            repeatable: true,
          },
        ]
      : [];
  return {
    description: say(
      host,
      `From the guild store. Pieces you may take at level ${levelOf(character)}: ${most}.`,
      `Aus dem Gildenlager. Stücke, die du auf Stufe ${levelOf(character)} nehmen darfst: ${most}.`,
    ),
    options: {
      'lantern-guild:gear:hand-lantern': {
        group: light,
        description: say(host, 'Burns for one night.', 'Brennt eine Nacht lang.'),
      },
      'lantern-guild:gear:rope': { group: heights, description: say(host, 'Twenty paces.', 'Zwanzig Schritt.') },
      'lantern-guild:gear:grapnel': {
        group: heights,
        description: say(host, 'Three iron hooks.', 'Drei eiserne Haken.'),
      },
      'lantern-guild:gear:spyglass': {
        group: sight,
        description: say(host, 'Brass, with a cracked lens.', 'Messing, mit gesprungener Linse.'),
        confirm: {
          title: say(host, 'Sign for the spyglass?', 'Für das Fernrohr unterschreiben?'),
          description: say(host, 'You pay for it if it breaks.', 'Geht es kaputt, bezahlst du es.'),
        },
      },
    },
    limits: [
      {
        options: [
          'lantern-guild:gear:hand-lantern',
          'lantern-guild:gear:rope',
          'lantern-guild:gear:grapnel',
          'lantern-guild:gear:spyglass',
        ],
        max: most,
        reason: say(
          host,
          `At level ${levelOf(character)} the store gives you at most ${most} pieces.`,
          `Auf Stufe ${levelOf(character)} gibt dir das Lager höchstens ${most} Stücke.`,
        ),
      },
      ...climbsFirst,
    ],
    owned: [
      ...tinderbox,
      {
        id: 'guild-coat',
        label: say(host, 'Guild coat', 'Gildenmantel'),
        origin: say(host, 'Everyone who joins', 'Alle, die beitreten'),
      },
    ],
  };
}

function callingOffer({ character, host }: Context): ChoiceState {
  const craft = { order: 1, label: say(host, 'Craft', 'Handwerk') };
  const command = { order: 2, label: say(host, 'Command', 'Befehl') };
  const path = pathOf(character);
  const tendsFirst =
    (character.values.lamp ?? 0) >= 2
      ? []
      : [
          {
            options: ['lantern-guild:calling:flamekeeper'],
            max: 0,
            reason: say(
              host,
              'Drill the lamp to 2 before you keep the flame.',
              'Übe die Lampe auf 2, bevor du die Flamme hütest.',
            ),
          },
        ];
  return {
    description: say(
      host,
      'From your promotion to level 2. Pick your calling.',
      'Von deiner Beförderung auf Stufe 2. Wähle deine Berufung.',
    ),
    options: {
      'lantern-guild:calling:lampwright': {
        group: craft,
        description: say(host, 'Build lanterns for others.', 'Laternen für andere bauen.'),
      },
      'lantern-guild:calling:flamekeeper': {
        group: craft,
        description: say(host, 'Tend the first flame.', 'Die erste Flamme hüten.'),
      },
      'lantern-guild:calling:night-captain': {
        group: command,
        description: say(host, 'Lead a round of five.', 'Eine Runde von fünf anführen.'),
        confirm: {
          title: say(host, 'Take command?', 'Den Befehl übernehmen?'),
          description: say(
            host,
            'You answer for every lantern of your round.',
            'Du haftest für jede Laterne deiner Runde.',
          ),
        },
      },
    },
    limits: tendsFirst,
    owned: path
      ? [{ id: path, label: nameOf(path, host), origin: say(host, 'Chosen when you joined', 'Beim Beitritt gewählt') }]
      : [],
  };
}

const offers: Partial<Record<string, (context: Context) => ChoiceState>> = {
  path: pathOffer,
  gear: gearOffer,
  calling: callingOffer,
};

const requiredEntries: Partial<Record<string, { prefix: string; en: string; de: string }>> = {
  path: { prefix: 'lantern-guild:path:', en: 'Choose a path.', de: 'Wähle einen Weg.' },
  calling: { prefix: 'lantern-guild:calling:', en: 'Choose a calling.', de: 'Wähle eine Berufung.' },
};

const abilities = ['lamp', 'rope', 'song'];

function sheetValues(character: CharacterDraft): Record<string, number> {
  const values = { ...character.values };
  for (const [key, selection] of Object.entries(character.choices)) {
    if (key.endsWith('#gifts')) {
      for (const [target, bonus] of Object.entries(selection.assign ?? {})) {
        values[target] = (values[target] ?? 0) + bonus;
      }
    }
  }
  const overrides = character.play?.overrides ?? {};
  const current = (key: string): number | undefined => overrides[key] ?? values[key];
  const path = pathOf(character);
  if (path) {
    values['passive.watch'] = 10 + (values.wit ?? 0);
    values['passive.hearing'] = 10 + (values.voice ?? 0);
    values['passive.nose'] = 10 + (values.grit ?? 0);
    values.readiness = (current('nerve') ?? 0) + 1;
    values.horn = (current('voice') ?? 0) + 2;
  }
  if (path === warden) {
    values['senses.dusk'] = 60;
    values['senses.stone'] = 30;
  }
  for (const ability of abilities) {
    const score = current(ability);
    if (score !== undefined) {
      values[`${ability}Modifier`] = score - 2;
    }
  }
  return values;
}

type Words = { en: string; de: string };

type Circumstance = { tone: RollCircumstance['tone']; reason: Words };

const circumstanceNames: Record<RollCircumstance['tone'], { label: Words; short: Words }> = {
  favorable: { label: { en: 'Advantage', de: 'Vorteil' }, short: { en: 'A', de: 'V' } },
  unfavorable: { label: { en: 'Disadvantage', de: 'Nachteil' }, short: { en: 'D', de: 'N' } },
  impossible: { label: { en: 'Not possible', de: 'Nicht möglich' }, short: { en: '—', de: '—' } },
};

type GuildRoll = {
  id: string;
  type: 'check' | 'save';
  value: string;
  label: Words;
  bonus?: number;
  circumstance?: Circumstance;
};

const guildRolls: GuildRoll[] = [
  { id: 'check-lamp', type: 'check', value: 'lampModifier', label: { en: 'Lamp check', de: 'Lampenprobe' } },
  {
    id: 'save-lamp',
    type: 'save',
    value: 'lampModifier',
    label: { en: 'Lamp save', de: 'Lampenrettung' },
    bonus: 2,
    circumstance: {
      tone: 'favorable',
      reason: { en: 'You know your own flame.', de: 'Du kennst deine eigene Flamme.' },
    },
  },
  { id: 'skill-wicks', type: 'check', value: 'lampModifier', label: { en: 'Wick reading', de: 'Dochtlesen' } },
  {
    id: 'check-rope',
    type: 'check',
    value: 'ropeModifier',
    label: { en: 'Ropework check', de: 'Seilprobe' },
    circumstance: {
      tone: 'unfavorable',
      reason: { en: 'Your hands are stiff from the frost.', de: 'Deine Hände sind vom Frost steif.' },
    },
  },
  { id: 'save-rope', type: 'save', value: 'ropeModifier', label: { en: 'Ropework save', de: 'Seilrettung' } },
  {
    id: 'skill-knots',
    type: 'check',
    value: 'ropeModifier',
    label: { en: 'Knot tying', de: 'Knotenkunde' },
    circumstance: {
      tone: 'impossible',
      reason: { en: 'You have no rope left.', de: 'Du hast kein Seil mehr.' },
    },
  },
  {
    id: 'check-song',
    type: 'check',
    value: 'songModifier',
    label: { en: 'Watch song check', de: 'Wachliedprobe' },
    circumstance: {
      tone: 'impossible',
      reason: { en: 'Your voice is gone until dawn.', de: 'Deine Stimme ist bis zum Morgen weg.' },
    },
  },
  {
    id: 'save-song',
    type: 'save',
    value: 'songModifier',
    label: { en: 'Watch song save', de: 'Wachliedrettung' },
    bonus: 2,
  },
  {
    id: 'skill-calls',
    type: 'check',
    value: 'songModifier',
    label: { en: 'Calling the hours', de: 'Stundenruf' },
    circumstance: {
      tone: 'unfavorable',
      reason: { en: 'The harbour wind drowns you out.', de: 'Der Hafenwind übertönt dich.' },
    },
  },
  {
    id: 'readiness',
    type: 'check',
    value: 'readiness',
    label: { en: 'Readiness', de: 'Bereitschaft' },
    circumstance: {
      tone: 'favorable',
      reason: { en: 'You sleep with your boots on.', de: 'Du schläfst in Stiefeln.' },
    },
  },
  { id: 'horn', type: 'check', value: 'horn', label: { en: 'Signal horn', de: 'Signalhorn' } },
];

const favouredDice: Partial<Record<RollCircumstance['tone'], string>> = {
  favorable: '2d20kh1',
  unfavorable: '2d20kl1',
};

function circumstanceOf({ tone, reason }: Circumstance, host: HostApiV1): RollCircumstance {
  const { label, short } = circumstanceNames[tone];
  return { tone, label: host.localize(label), short: host.localize(short), reason: host.localize(reason) };
}

function describedRoll(roll: GuildRoll, value: number, host: HostApiV1): RollDescription {
  const modifier = value + (roll.bonus ?? 0);
  const die = (roll.circumstance && favouredDice[roll.circumstance.tone]) ?? '1d20';
  const dice = modifier === 0 ? die : `${die}${modifier > 0 ? '+' : ''}${modifier}`;
  return {
    id: roll.id,
    type: roll.type,
    label: host.localize(roll.label),
    modifier,
    dice,
    text: dice,
    ...(roll.bonus ? { proficiency: 'proficient' as const } : {}),
    ...(roll.circumstance ? { circumstance: circumstanceOf(roll.circumstance, host) } : {}),
  };
}

export default definePlugin({
  deriveStats(character) {
    const values = sheetValues(character);
    return pathOf(character) === warden ? { values, resources: { breath: { max: 8 }, oil: { max: 3 } } } : { values };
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
      outcome: total >= (roll.difficulty ?? 8) ? 'success' : 'failure',
    };
  },

  describeRolls({ character, rolls }, host) {
    if (rolls || !character) {
      return [];
    }
    const values = { ...sheetValues(character), ...character.play?.overrides };
    return guildRolls.flatMap((roll) => {
      const value = values[roll.value];
      return value === undefined ? [] : [describedRoll(roll, value, host)];
    });
  },

  options({ step, character }, host): StepOptions {
    const open = openChoices(character, (id) => host.entries.get<Entry>(id));
    const context = { character, host, open };
    const offer = offers[step];
    if (offer) {
      return { offer: offer(context) };
    }
    const ids = choicesByStep[step];
    if (!ids) {
      return {};
    }
    const choices = open.filter(({ choice }) => ids.includes(choice.id));
    return {
      choices,
      states: Object.fromEntries(
        choices.flatMap(({ key, choice }) => {
          const state = choiceStates[choice.id];
          return state ? [[key, state(context)]] : [];
        }),
      ),
    };
  },

  validateStep({ step, character }, host) {
    const required = requiredEntries[step];
    return !required || character.entries.some(({ id }) => id.startsWith(required.prefix))
      ? []
      : [{ code: 'missing-entry', message: say(host, required.en, required.de) }];
  },
});
