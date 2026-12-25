import type {
  CharacterDraft,
  FindEntry,
  LocalizedText,
  PluginPack,
  Workflow,
  WorkflowField,
} from '@lorewyrm/plugin-api';

import { ArticleStatus } from '../articles/article-status';
import type { Localize } from '../rule-engine/use-localize';
import { ownedIdsOfStep } from '../workflows/owned-ids-of-step';

type MaybeText = string | null | undefined;

export type NpcArticle = {
  name?: MaybeText;
  status?: MaybeText;
  npc?: { appearance?: MaybeText; background?: MaybeText } | null;
};

export type PublicNpcTexts = { name: MaybeText; appearance: MaybeText; background: MaybeText };

export function publicNpcTexts(article: NpcArticle | null | undefined): PublicNpcTexts | null {
  if (article?.status !== ArticleStatus.Published) {
    return null;
  }
  return { name: article.name, appearance: article.npc?.appearance, background: article.npc?.background };
}

type PlayerSubject = {
  kind: 'player';
  name: MaybeText;
  character: CharacterDraft | null;
  pack: PluginPack | null;
  find: FindEntry;
};

export type PromptSubject = PlayerSubject | { kind: 'npc'; texts: PublicNpcTexts | null };

export type PromptLabels = { intro: string; name: string; level: string; appearance: string; background: string };

export type CharacterImagePromptInput = {
  subject: PromptSubject;
  localize: Localize;
  labels: PromptLabels;
};

type Line = readonly [label: string, value: MaybeText];
type Step = Workflow['steps'][number];

function entryLines({ character, pack, find }: PlayerSubject, steps: readonly Step[], localize: Localize): Line[] {
  if (!character || !pack) {
    return [];
  }
  return steps
    .filter((step) => step.kind === 'select-entry')
    .map((step) => {
      const names: LocalizedText[] = ownedIdsOfStep(step.entries, character, find).flatMap((id) => {
        const entry = find(id);
        return entry ? [entry.name] : [];
      });
      return [localize(step.label), names.map(localize).join(', ')] as const;
    });
}

function fieldText(field: WorkflowField, value: unknown, localize: Localize): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }
  const option = field.options?.find(({ id }) => id === value);
  return option ? localize(option.label) : String(value);
}

function detailLines({ character }: PlayerSubject, steps: readonly Step[], localize: Localize): Line[] {
  const details: Record<string, unknown> = { ...(character?.data?.details as Record<string, unknown> | undefined) };
  return steps
    .filter((step) => step.kind === 'text')
    .flatMap((step) => step.fields ?? [])
    .map((field) => [localize(field.label), fieldText(field, details[field.id], localize)] as const);
}

function playerLines(subject: PlayerSubject, labels: PromptLabels, localize: Localize): Line[] {
  const steps = subject.pack?.workflows?.find((workflow) => workflow.kind === 'create')?.steps ?? [];
  return [
    [labels.name, subject.name],
    ...entryLines(subject, steps, localize),
    [labels.level, subject.character?.level?.toString()],
    ...detailLines(subject, steps, localize),
  ];
}

export function characterImagePrompt({ subject, localize, labels }: CharacterImagePromptInput): string {
  const lines: Line[] =
    subject.kind === 'player'
      ? playerLines(subject, labels, localize)
      : [
          [labels.name, subject.texts?.name],
          [labels.appearance, subject.texts?.appearance],
          [labels.background, subject.texts?.background],
        ];
  const facts = lines.flatMap(([label, value]) => (value?.trim() ? [`${label}: ${value.trim()}`] : []));
  return [labels.intro, ...facts].join('\n');
}
