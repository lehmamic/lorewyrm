import {
  type CharacterDraft,
  choiceKey,
  countRange,
  definePlugin,
  type Entry,
  type EntryLevels,
  entryLevelsOf,
  type HostApiV1,
  type LocalizedText,
  type OpenChoice,
  pickedIds,
  type PluginPack,
  type StepIssue,
  type StepOptions,
  type StepRequest,
  sum,
  traceEntries,
} from '@lorewyrm/plugin-api';

import { workflows } from '../pack.json';

type FolkData = { vigor: number; grit: number };
type TradeData = { die: 8 | 10 };

type Trade = { entry: Entry; slug: string; level: number; die: TradeData['die'] };

const levels = entryLevelsOf({ workflows } as Pick<PluginPack, 'workflows'>) as EntryLevels;
const risingTrade = choiceKey(levels.workflow, levels.choice);

const missingEntries: Partial<Record<string, LocalizedText>> = {
  folk: { en: 'Choose a folk.', de: 'Wähle ein Volk.' },
  upbringing: { en: 'Choose an upbringing.', de: 'Wähle eine Herkunft.' },
  trade: { en: 'Choose a trade.', de: 'Wähle ein Handwerk.' },
};

const finder = (host: HostApiV1) => (id: string) => host.entries.get<Entry>(id);

function traced(character: CharacterDraft, host: HostApiV1) {
  return traceEntries(character, finder(host), levels);
}

function tradesOf(character: CharacterDraft, host: HostApiV1): Trade[] {
  return traced(character, host).flatMap(({ id, entry, level }) =>
    entry?.type === 'trade' && level > 0
      ? [{ entry, slug: id.split(':')[2]!, level, die: (entry.data as TradeData).die }]
      : [],
  );
}

function tradeTexts(trades: readonly Trade[]): LocalizedText {
  const inLanguage = (locale: 'en' | 'de') =>
    trades.map(({ entry: { name }, level }) => `${name[locale] ?? name.en} ${level}`).join(' / ');
  return { en: inLanguage('en'), de: inLanguage('de') };
}

function choicesOf(character: CharacterDraft, host: HostApiV1): OpenChoice[] {
  return traced(character, host).flatMap(({ choices }) => choices);
}

function openedChoices({ workflow, step, character, kept }: StepRequest, host: HostApiV1): OpenChoice[] | undefined {
  if (workflow === 'create' && step === 'choices') {
    return choicesOf(character, host);
  }
  if (workflow !== levels.workflow || step !== 'growth') {
    return undefined;
  }
  // Without a pick the new level still counts for the first trade
  return character.choices[risingTrade] ? choicesOf(character, host).filter(({ key }) => !kept?.choices[key]) : [];
}

function tradeStates({ character }: StepRequest, host: HostApiV1): StepOptions {
  const { [risingTrade]: _, ...choices } = character.choices;
  const before = tradesOf({ ...character, level: (character.level ?? 1) - 1, choices }, host);
  return {
    states: {
      [risingTrade]: {
        options: Object.fromEntries(
          before.map(({ entry, level }) => [
            entry.id,
            {
              description: host.localize({
                en: `You have level ${level} in this trade.`,
                de: `Du hast Stufe ${level} in diesem Handwerk.`,
              }),
            },
          ]),
        ),
      },
    },
  };
}

function folkOf(character: CharacterDraft, host: HostApiV1): FolkData | undefined {
  return traced(character, host).find(({ entry }) => entry?.type === 'folk')?.entry?.data as FolkData | undefined;
}

export default definePlugin({
  deriveStats(character, host) {
    const trades = tradesOf(character, host);
    const folk = folkOf(character, host);
    const grit = folk?.grit ?? 0;
    const diceOf = (die: TradeData['die']) =>
      sum(trades.filter((trade) => trade.die === die).map(({ level }) => level));
    const vigorOf = ({ die, level }: Trade) => level * (die / 2 + 1 + grit);
    return {
      values: {
        level: character.level ?? 1,
        grit,
        'dieSides.d8': 8,
        'dieSides.d10': 10,
        ...Object.fromEntries(trades.map(({ slug, level }) => [`tradeLevels.${slug}`, level])),
      },
      resources: {
        vigor: { max: (folk?.vigor ?? 0) + sum(trades.map(vigorOf)), recharge: 'night' },
        'tradeDice.d8': { max: diceOf(8), recharge: 'night' },
        'tradeDice.d10': { max: diceOf(10), recharge: 'night' },
      },
      texts: { trades: tradeTexts(trades) },
      entries: traced(character, host).map(({ id, sources }) => {
        const roles = sources.flatMap(({ role }) => role ?? []);
        return { id, ...(roles.length > 0 ? { roles } : {}) };
      }),
    };
  },

  resolveRoll({ roll, character }, host) {
    if (roll.type !== 'check') {
      throw new Error(`Unknown roll type ${roll.type}`);
    }
    const rolled = host.dice.roll(roll.dice ?? '2d6');
    const total = rolled.total + (character?.values[roll.stat] ?? 0);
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
    const modifier = folkOf(character, host)?.grit ?? 0;
    const dice = modifier > 0 ? `2d6+${modifier}` : '2d6';
    return [
      {
        id: 'grit',
        type: 'check',
        label: host.localize({ en: 'Grit check', de: 'Zähigkeitsprobe' }),
        modifier,
        dice,
        text: dice,
      },
    ];
  },

  options(request, host): StepOptions {
    if (request.workflow === levels.workflow && request.step === levels.choice) {
      return tradeStates(request, host);
    }
    const choices = openedChoices(request, host);
    return choices ? { choices } : {};
  },

  validateStep(request, host): StepIssue[] {
    const { workflow, step, character } = request;
    const missing = missingEntries[step];
    if (missing) {
      const isRise = workflow === levels.workflow;
      const isChosen = isRise
        ? pickedIds(character.choices[risingTrade]).length === 1
        : character.entries.some(({ id }) => id.startsWith(`twin-trades:${step}:`));
      return isChosen
        ? []
        : [{ code: `missing-${step}`, message: host.localize(missing), ...(isRise && { choice: risingTrade }) }];
    }
    return (openedChoices(request, host) ?? []).flatMap(({ key, choice }) =>
      choice.type === 'pick' && pickedIds(character.choices[key]).length < countRange(choice.count).min
        ? [
            {
              code: 'open-choice',
              choice: key,
              message: host.localize({ en: 'Choose as many as asked.', de: 'Wähle so viele wie verlangt.' }),
            },
          ]
        : [],
    );
  },
});
