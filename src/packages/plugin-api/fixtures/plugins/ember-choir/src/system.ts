import {
  type CharacterDraft,
  definePlugin,
  type DerivedStats,
  type Entry,
  type HostApiV1,
  type LocalizedText,
  openChoices,
  type RollDescription,
  type StepIssue,
  type StepRequest,
  traceEntries,
} from '@lorewyrm/plugin-api';

type DamageKind = 'bruise' | 'burn' | 'frost' | 'mend';

type VerseDamage = { die: string; kind: DamageKind; isAlternative?: boolean };

type VerseData = {
  circle: 0 | 1 | 2;
  isGift?: boolean;
  rolls?: { type: 'attack' | 'save' | 'heal'; damage: VerseDamage[] }[];
};

const damageTypes: Record<DamageKind, LocalizedText> = {
  bruise: { en: 'bludgeoning', de: 'Wucht' },
  burn: { en: 'fire', de: 'Feuer' },
  frost: { en: 'cold', de: 'Kälte' },
  mend: { en: 'healing', de: 'Heilung' },
};

const groups: NonNullable<DerivedStats['groups']> = [
  { id: 'hums', label: { en: 'Hums', de: 'Summtöne' } },
  { id: 'verse-1', label: { en: '1st verse', de: '1. Strophe' }, resources: ['breaths.first', 'breaths.hummed'] },
  { id: 'verse-2', label: { en: '2nd verse', de: '2. Strophe' }, resources: ['breaths.second'] },
  { id: 'verse-3', label: { en: '3rd verse', de: '3. Strophe' }, resources: ['breaths.third'] },
  { id: 'gifts', label: { en: 'Gifts', de: 'Gaben' } },
];

const candleSong = 'ember-choir:verse:candle-song';

function tracedOf(character: CharacterDraft, host: HostApiV1) {
  return traceEntries(character, (id) => host.entries.get<Entry>(id));
}

function scoresOf(character: CharacterDraft) {
  const voice = character.values.voice ?? 3;
  const grit = character.values.grit ?? 1;
  return { voice, grit, voiceAttack: voice + 2, voiceDifficulty: 10 + voice, giftDifficulty: 10 + grit };
}

function groupOf(entry: Entry | null): string | undefined {
  if (entry?.type === 'feature') {
    return 'gifts';
  }
  if (entry?.type !== 'verse') {
    return undefined;
  }
  const { circle } = entry.data as VerseData;
  return circle === 0 ? 'hums' : `verse-${circle}`;
}

function verseRolls(entry: Entry, character: CharacterDraft, host: HostApiV1): RollDescription[] {
  const { rolls = [], isGift = false } = entry.data as VerseData;
  const scores = scoresOf(character);
  const overrides = character.play?.overrides;
  const attack = overrides?.voiceAttack ?? scores.voiceAttack;
  const difficulty = isGift ? scores.giftDifficulty : (overrides?.voiceDifficulty ?? scores.voiceDifficulty);
  const slug = entry.id.split(':')[2]!;
  const grit = host.localize({ en: 'Grit', de: 'Mumm' });

  return rolls.map((roll): RollDescription => {
    const id = `${slug}-${roll.type}`;
    const damage = roll.damage.map(({ die, kind, isAlternative }, index): RollDescription => ({
      id: `${id}-damage-${index + 1}`,
      type: 'damage',
      entry: entry.id,
      dice: die,
      damageType: host.localize(damageTypes[kind]),
      text: die,
      ...(isAlternative ? { alternative: true, label: host.localize({ en: 'Outdoors', de: 'Draussen' }) } : {}),
    }));
    const shared = { id, entry: entry.id, label: host.localize(entry.name) };
    if (roll.type === 'heal') {
      return { ...damage[0]!, ...shared };
    }
    if (roll.type === 'save') {
      return {
        ...shared,
        type: 'save',
        difficulty,
        stat: grit,
        onSuccess: 'half',
        text: host.localize({ en: `DC ${difficulty} ${grit}`, de: `SG ${difficulty} ${grit}` }),
        damage,
      };
    }
    return { ...shared, type: 'attack', dice: `1d20+${attack}`, modifier: attack, text: `+${attack}`, damage };
  });
}

function isVerseStep(step: string): boolean {
  return step === 'verses' || step === 'new-verses';
}

function issuesOf({ step, character }: StepRequest, host: HostApiV1): StepIssue[] {
  const issue = (code: string, en: string, de: string, choice?: string): StepIssue => ({
    code,
    message: host.localize({ en, de }),
    ...(choice ? { choice } : {}),
  });
  if (step === 'calling') {
    return character.entries.some(({ id }) => id.startsWith('ember-choir:calling:'))
      ? []
      : [issue('missing-entry', 'Choose a calling.', 'Wähle eine Berufung.')];
  }
  if (!isVerseStep(step)) {
    return [];
  }
  const open = openChoices(character, (id) => host.entries.get<Entry>(id));
  const verses = open.flatMap(({ key, choice }) =>
    choice.type === 'pick' && choice.list === 'verses' ? (character.choices[key]?.entries ?? []) : [],
  );
  const repeated =
    new Set(verses).size === verses.length
      ? []
      : [issue('repeated-verse', 'Choose each verse only once.', 'Wähle jede Strophe nur einmal.')];
  const miscounted = open.flatMap(({ key, choice }) =>
    choice.type !== 'pick' || (character.choices[key]?.entries?.length ?? 0) === choice.count
      ? []
      : [issue('wrong-count', 'Choose as many as asked.', 'Wähle so viele wie verlangt.', key)],
  );
  return [...repeated, ...miscounted];
}

export default definePlugin({
  deriveStats(character, host) {
    const traced = tracedOf(character, host);
    const level = character.level ?? 1;
    const { voice, grit, voiceAttack, voiceDifficulty, giftDifficulty } = scoresOf(character);
    return {
      values: { level, voice, grit, voiceAttack, voiceDifficulty, giftDifficulty },
      resources: {
        'breaths.first': { max: level > 1 ? 3 : 2, recharge: 'night' },
        'breaths.hummed': { max: 1, recharge: 'breather' },
        'breaths.second': { max: 2, recharge: 'night' },
        'breaths.third': { max: 1, recharge: 'night' },
        'gifts.candle': { max: 1, recharge: 'breather' },
        lozenges: { max: 3, recharge: 'night' },
      },
      texts: {
        voiceModifier: { en: `+${voice} (VOX)`, de: `+${voice} (STI)` },
        giftModifier: { en: `+${grit} (GRIT)`, de: `+${grit} (MUM)` },
      },
      entries: traced.map(({ id, entry, sources }) => {
        const roles = sources.flatMap(({ role }) => role ?? []);
        const group = groupOf(entry);
        return { id, ...(roles.length === sources.length ? { roles } : {}), ...(group ? { group } : {}) };
      }),
      groups,
      actions: traced.some(({ id }) => id === candleSong)
        ? [
            {
              id: 'candle-song',
              label: { en: 'Candle song', de: 'Kerzenlied' },
              group: 'action',
              resource: 'gifts.candle',
              entry: candleSong,
            },
          ]
        : [],
    };
  },

  describeRolls({ character, rolls }, host) {
    if (rolls || !character) {
      return [];
    }
    const attack = character.play?.overrides?.voiceAttack ?? scoresOf(character).voiceAttack;
    return [
      {
        id: 'voice-attack',
        type: 'attack',
        label: host.localize({ en: 'Verse attack', de: 'Strophenangriff' }),
        modifier: attack,
        dice: `1d20+${attack}`,
        text: `+${attack}`,
      },
      ...tracedOf(character, host).flatMap(({ entry }) =>
        entry?.type === 'verse' ? verseRolls(entry, character, host) : [],
      ),
    ];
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

  validateStep(request, host) {
    return issuesOf(request, host);
  },
});
