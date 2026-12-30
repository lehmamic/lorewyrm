import {
  type CharacterDraft,
  type Choice,
  choiceKey,
  type ChoiceState,
  chosenOptions,
  countRange,
  definePlugin,
  type Entry,
  type EntryOrigin,
  type HostApiV1,
  type LocalizedText,
  pickedIds,
  splitPickKey,
  type StepChoice,
  type StepIssue,
  type StepOptions,
  type StepRequest,
  sum,
  traceEntries,
} from '@lorewyrm/plugin-api';

const echo = 'charm-loom:charm:echo';
const kindle = 'charm-loom:charm:kindle';
const list = 'charms';

const colorChoice: Choice = {
  id: 'color',
  type: 'pick',
  label: { en: 'Color of the spark', de: 'Farbe des Funkens' },
  count: 1,
  options: [
    { id: 'gold', label: { en: 'Gold', de: 'Gold' } },
    { id: 'violet', label: { en: 'Violet', de: 'Violett' } },
    { id: 'white', label: { en: 'White', de: 'Weiß' } },
  ],
};

const finder = (host: HostApiV1) => (id: string) => host.entries.get<Entry>(id);

const slugOf = (key: string) => splitPickKey(key).base.split('#')[1]!;

// Picks in different choices share the choices in the pack, a key with the choice in it keeps these apart.
const colorKey = ({ from, pick }: EntryOrigin) => choiceKey(kindle, `color-${slugOf(from)}`, pick);

function charmsOf(character: CharacterDraft, host: HostApiV1) {
  return traceEntries(character, finder(host)).filter(({ entry }) => entry?.type === 'charm');
}

function colorChoices(character: CharacterDraft, host: HostApiV1): StepChoice[] {
  const { sources = [] } = charmsOf(character, host).find(({ id }) => id === kindle) ?? {};
  return sources.map((source) => ({ key: colorKey(source), choice: colorChoice }));
}

const isOfList = ({ choice }: StepChoice) => choice.type === 'pick' && choice.list === list;

function offeredChoices({ workflow, step, character, kept }: StepRequest, host: HostApiV1): StepChoice[] {
  if (step !== 'charms') {
    return [];
  }
  const own = traceEntries(character, finder(host)).flatMap(({ choices }) => choices);
  const all = [...own, ...colorChoices(character, host)];
  const isMade = ({ key }: StepChoice) => kept?.choices[key] !== undefined;
  return workflow === 'create' ? all : all.filter((open) => isOfList(open) || !isMade(open));
}

const mostOf: Readonly<Record<string, number>> = { [echo]: 2, [kindle]: 3 };

function tooManyText(id: string, host: HostApiV1): string {
  return id === echo
    ? host.localize({ en: 'Two echoes at most.', de: 'Höchstens zwei Echos.' })
    : host.localize({ en: 'Three sparks at most.', de: 'Höchstens drei Funken.' });
}

function charmState(key: string, host: HostApiV1): ChoiceState {
  return {
    options: {
      [echo]: { repeatable: true },
      [kindle]: { repeatable: true, choices: [colorKey({ from: key, root: key })] },
    },
    limits: Object.entries(mostOf).map(([id, max]) => ({ options: [id], max, reason: tooManyText(id, host) })),
  };
}

function statesOf(choices: readonly StepChoice[], host: HostApiV1): StepOptions['states'] {
  return Object.fromEntries(
    choices.flatMap((open): [string, ChoiceState][] => {
      if (isOfList(open)) {
        return [[open.key, charmState(open.key, host)]];
      }
      return slugOf(open.key) === 'gift' ? [[open.key, { options: { pearl: { repeatable: true } } }]] : [];
    }),
  );
}

// The host counts a limit for each choice, only the plugin knows that the charms of all levels count together.
function overLimit(choices: readonly StepChoice[], character: CharacterDraft, host: HostApiV1): StepIssue[] {
  const lists = choices.filter(isOfList).map(({ key }) => pickedIds(character.choices[key]));
  return Object.entries(mostOf).flatMap(([id, max]) => {
    const counts = lists.map((picked) => picked.filter((one) => one === id).length);
    const isReported = counts.some((count) => count > max);
    return !isReported && sum(counts) > max ? [{ code: 'too-many', message: tooManyText(id, host) }] : [];
  });
}

function tiedCharms(character: CharacterDraft, host: HostApiV1): LocalizedText {
  const inLanguage = (locale: 'en' | 'de') => {
    const text = (localized: LocalizedText) => localized[locale] ?? localized.en;
    return charmsOf(character, host)
      .flatMap(({ id, entry, sources }) =>
        sources.map((source) => {
          const skill = pickedIds(character.choices[choiceKey(echo, 'skill', source.pick)])[0];
          const detail =
            id === echo
              ? skill && host.entries.get<Entry>(skill)?.name
              : id === kindle && chosenOptions(colorChoice, character.choices[colorKey(source)])[0]?.label;
          return detail ? `${text(entry!.name)} (${text(detail)})` : text(entry!.name);
        }),
      )
      .join(', ');
  };
  return { en: inLanguage('en'), de: inLanguage('de') };
}

export default definePlugin({
  deriveStats(character, host) {
    const charms = charmsOf(character, host);
    return {
      values: { level: character.level ?? 1, threads: charms.flatMap(({ sources }) => sources).length },
      texts: { tied: tiedCharms(character, host) },
      entries: traceEntries(character, finder(host)).map(({ id }) => ({ id })),
    };
  },

  resolveRoll({ roll }, host) {
    if (roll.type !== 'check') {
      throw new Error(`Unknown roll type ${roll.type}`);
    }
    const rolled = host.dice.roll('2d6');
    const outcome = rolled.total >= (roll.difficulty ?? 8) ? 'success' : 'failure';
    return { type: 'check', total: rolled.total, dice: rolled.dice, outcome };
  },

  options(request, host): StepOptions {
    const choices = offeredChoices(request, host);
    return request.step === 'charms' ? { choices, states: statesOf(choices, host) } : {};
  },

  validateStep(request, host): StepIssue[] {
    const { step, character } = request;
    if (step === 'calling' && character.entries.length === 0) {
      return [
        { code: 'missing-calling', message: host.localize({ en: 'Choose a calling.', de: 'Wähle eine Berufung.' }) },
      ];
    }
    const choices = offeredChoices(request, host);
    const open = choices.flatMap(({ key, choice }): StepIssue[] =>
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
    return [...open, ...overLimit(choices, character, host)];
  },
});
