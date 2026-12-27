import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { CharacterDraft, KeptChoices, PluginPack, Workflow } from '@lorewyrm/plugin-api';
import { repositoryRoot } from '@lorewyrm/plugin-api/testing/repository';

import { characterForWorkflow, keptChoicesOf, newCharacter } from './character-state';

type NewCase = { name: string; systemId: string; level: number; pack: PluginPack; expected: CharacterDraft };
type WorkflowCase = {
  name: string;
  workflow: Workflow;
  finished: CharacterDraft;
  started: CharacterDraft;
  kept: KeptChoices;
};

const cases = JSON.parse(
  readFileSync(join(repositoryRoot, 'src/packages/plugin-api/fixtures/character-state-cases.json'), 'utf8'),
) as { new: NewCase[]; workflow: WorkflowCase[] };

describe('the character state without a server', () => {
  it.each(cases.new)('$name', ({ pack, systemId, level, expected }) => {
    expect(newCharacter(pack, systemId, level)).toEqual(expected);
  });

  it.each(cases.workflow)('$name', ({ workflow, finished, started, kept }) => {
    const before = structuredClone(finished);

    expect(characterForWorkflow(finished, workflow)).toEqual(started);
    expect(keptChoicesOf(finished, workflow)).toEqual(kept);
    expect(finished).toEqual(before);
  });
});
