import type { CharacterDraft, ChoiceSelection, KeptChoices, PluginPack, Workflow } from '@lorewyrm/plugin-api';

// Why: mirrors CharacterState of the server, checked with the same cases.
type StartedWorkflow = Pick<Workflow, 'id' | 'kind'>;

export function newCharacter(pack: Pick<PluginPack, 'values'>, systemId: string, level = 1): CharacterDraft {
  const values = Object.fromEntries(
    Object.entries(pack.values ?? {}).flatMap(([key, value]) =>
      value.default === undefined ? [] : [[key, value.default]],
    ),
  );
  return { systemId, level, values, choices: {}, entries: [] };
}

const picked = (selection: ChoiceSelection | undefined) => (selection?.entries ?? []).map((id) => ({ id }));

export function characterForWorkflow(finished: CharacterDraft, { id, kind }: StartedWorkflow): CharacterDraft {
  const level = finished.level ?? 0;
  const choices: CharacterDraft['choices'] = {};
  const moved: CharacterDraft['choices'] = {};
  const entries = [...finished.entries];
  for (const [key, selection] of Object.entries(finished.choices)) {
    if (!key.startsWith(`${id}#`)) {
      choices[key] = selection;
      continue;
    }
    entries.push(...picked(selection));
    if (kind === 'advance') {
      moved[`${id}@${level}${key.slice(id.length)}`] = selection;
    }
  }
  return {
    ...finished,
    ...(kind === 'advance' && { level: level + 1 }),
    choices: { ...choices, ...moved },
    entries,
  };
}

export function keptChoicesOf(finished: CharacterDraft, workflow: StartedWorkflow): KeptChoices {
  const choices = Object.entries(finished.choices).filter(
    ([key]) => workflow.kind !== 'advance' || !key.startsWith(`${workflow.id}#`),
  );
  return {
    choices: Object.fromEntries(choices),
    // Why: the entries the workflow starts with, so earlier picks of its own choices count as kept entries.
    entries: characterForWorkflow(finished, workflow).entries.map(({ id }) => id),
  };
}
