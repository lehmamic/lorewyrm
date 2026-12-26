import {
  type CharacterDraft,
  definePlugin,
  type Entry,
  type HostApiV1,
  type LocalizedText,
  type StepIssue,
} from '@lorewyrm/plugin-api';

type FolkData = { vigor: number; stride: number; tide: number; darkSight: number; defenses: string[] };
type CallingData = { vigorPerLevel: number; reserveSides: number; grit: number; wits: number };
type PathData = { wits: number };

const experienceByLevel = [0, 10, 25, 45, 70] as const;

const missing: Record<string, LocalizedText> = {
  folk: { en: 'Choose a folk.', de: 'Wähle ein Volk.' },
  calling: { en: 'Choose a calling.', de: 'Wähle eine Berufung.' },
  path: { en: 'Choose a path.', de: 'Wähle einen Pfad.' },
};

function entryOfType(character: CharacterDraft, type: string, host: HostApiV1): Entry | undefined {
  return character.entries
    .map((owned) => host.entries.get<Entry>(owned.id))
    .find((entry): entry is Entry => entry?.type === type);
}

function callingText(calling: Entry | undefined, path: Entry | undefined): LocalizedText | undefined {
  if (!calling || !path) {
    return calling?.name;
  }
  return {
    en: `${calling.name.en} of the ${path.name.en}`,
    de: `${calling.name.de ?? calling.name.en} vom ${path.name.de ?? path.name.en}`,
  };
}

export default definePlugin({
  deriveStats(character, host) {
    const folk = entryOfType(character, 'folk', host)?.data as FolkData | undefined;
    const callingEntry = entryOfType(character, 'calling', host);
    const calling = callingEntry?.data as CallingData | undefined;
    const pathEntry = entryOfType(character, 'path', host);
    const path = pathEntry?.data as PathData | undefined;
    const level = Math.min(Math.max(character.level ?? 1, 1), experienceByLevel.length);
    const next = experienceByLevel[level];
    const wits = (calling?.wits ?? 0) + (path?.wits ?? 0);
    const text = callingText(callingEntry, pathEntry);
    return {
      values: {
        grit: calling?.grit ?? 0,
        wits,
        tide: folk?.tide ?? 0,
        ward: 10 + wits,
        stride: folk?.stride ?? 0,
        initiative: wits,
        'reserveDie.sides': calling?.reserveSides ?? 0,
        'experience.current': experienceByLevel[level - 1]!,
        ...(next === undefined ? {} : { 'experience.next': next }),
        'sight.fog': folk?.tide ?? 0,
        'sight.night': folk?.darkSight ?? 0,
        ...Object.fromEntries((folk?.defenses ?? []).map((key) => [key, 1])),
      },
      resources: {
        vigor: { max: (folk?.vigor ?? 0) + (level - 1) * (calling?.vigorPerLevel ?? 0), recharge: 'long-rest' },
        reserves: { max: level, recharge: 'long-rest' },
        'omens.lanterns': { max: 3, recharge: 'long-rest' },
        'omens.depths': { max: 3, recharge: 'long-rest' },
      },
      texts: {
        ...(text ? { calling: text } : {}),
        oath: { en: 'No light goes out while I stand.', de: 'Kein Licht erlischt, solange ich stehe.' },
      },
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

  validateStep({ step, character }, host): StepIssue[] {
    const message = missing[step];
    return !message || entryOfType(character, step, host)
      ? []
      : [{ code: `missing-${step}`, message: host.localize(message) }];
  },
});
