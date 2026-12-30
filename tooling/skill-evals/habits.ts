import type { AgentRun } from './cases.ts';

// Only what is clear without judgment, the judge of the evals finds the rest
const habits = {
  dash: /(?:[^\s|\d][ \t]+[–—-][ \t]+(?=\S)|\d[ \t]+[–—-][ \t]+(?=[^\s\d])|\p{L}—(?=\p{L}))/gu,
  'two halves':
    /\bnicht (?:nur|bloss|bloß|einfach nur)(?!\p{L})[^.!?\n]{1,120}?(?:\bsondern\b|[,;] (?:er|sie|es)\b)|(?:\bnot|n['’]t) (?:just|only|merely|simply)\b[^.!?\n]{1,120}?(?:\bbut\b|[,;] (?:it|she|he|they)\b)|\bmehr als nur\b|\bmore than just\b/giu,
  word: /\b(?:additionally|crucial|delv(?:e|es|ed|ing)|pivotal|showcas(?:e|es|ed|ing)|testament to|underscor(?:e|es|ed|ing)|vibrant|tapestry|stands as|boasts|zentrale Rolle|facettenreich\w*|pulsierend\w*|einzigartig\w*|atemberaubend\w*|geheimnisvoll\w*|zeug(?:t|en) von|Zusammenfassend)\b/giu,
  emoji: /\p{Emoji_Presentation}|\p{Emoji}\uFE0F/gu,
  'chat phrase':
    /\b(?:gute Frage|great question|ich hoffe, das hilft|hope this helps|let me know if|sag(?:e)? (?:mir )?(?:gerne? )?Bescheid)\b|^(?:gerne?|natürlich|certainly|of course|sure|absolutely)[!,.]/gimu,
};

export type Habit = { habit: string; text: string };
export type Habits = { found: Habit[]; words: number };

export function countHabits(text: string): Habits {
  return {
    found: Object.entries(habits).flatMap(([habit, pattern]) =>
      [...text.matchAll(pattern)].map((match) => ({
        habit,
        text: text
          .slice(Math.max(0, match.index - 20), match.index + match[0].length + 20)
          .replaceAll(/\s+/g, ' ')
          .trim(),
      })),
    ),
    words: text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0,
  };
}

const textsOf = (value: unknown): string[] =>
  typeof value === 'string'
    ? [value]
    : typeof value === 'object' && value !== null
      ? Object.values(value).flatMap(textsOf)
      : [];

// Saved text and answer stay apart, because the answer reports on the saved text
export function writtenTexts({ turns }: AgentRun): string[] {
  const saved = turns
    .flatMap(({ calls }) => calls)
    .filter(({ name, isError }) => !isError && /^(?:create|update|add)_/.test(name))
    .flatMap(({ input }) => textsOf(input))
    .filter((text) => /\s/.test(text)); // An id or a category has no space
  return [[...new Set(saved)], turns.map(({ answer }) => answer)]
    .map((texts) => texts.join('\n\n'))
    .filter((text) => text !== '');
}
