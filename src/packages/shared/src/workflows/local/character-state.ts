import {
  type CharacterDraft,
  choiceKey,
  type KeptChoices,
  numberedPicks,
  type PluginPack,
  type Workflow,
} from '@lorewyrm/plugin-api';

// Why: mirrors CharacterState of the server, checked with the same cases.
type StartedWorkflow = Pick<Workflow, 'id' | 'kind' | 'entryLevels'>;

export function newCharacter(pack: Pick<PluginPack, 'values'>, systemId: string, level = 1): CharacterDraft {
  const values = Object.fromEntries(
    Object.entries(pack.values ?? {}).flatMap(([key, value]) =>
      value.default === undefined ? [] : [[key, value.default]],
    ),
  );
  return { systemId, level, values, choices: {}, entries: [] };
}

export function characterForWorkflow(finished: CharacterDraft, workflow: StartedWorkflow): CharacterDraft {
  const { id, kind, entryLevels } = workflow;
  const level = finished.level ?? 0;
  const choices: CharacterDraft['choices'] = {};
  const moved: CharacterDraft['choices'] = {};
  const entries = [...finished.entries];
  for (const [key, selection] of Object.entries(finished.choices)) {
    if (!key.startsWith(`${id}#`)) {
      choices[key] = selection;
      continue;
    }
    const isRise = entryLevels !== undefined && key === choiceKey(id, entryLevels.choice);
    for (const { id: picked, pick } of numberedPicks(selection.entries ?? [])) {
      if (!isRise || entries.every((entry) => entry.id !== picked)) {
        entries.push({ id: picked, ...(pick > 1 && { pick }) });
      }
    }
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
