import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { schemaErrors } from '../../../../tooling/system-api-schema.ts';
import { findPluginDirectories } from './testing';

const plugins = findPluginDirectories();

const outputDefinition = {
  deriveStats: 'DerivedStats',
  resolveRoll: 'RollResult',
  validateChoices: 'ChoiceIssues',
  migrate: 'CharacterDraft',
  describeRolls: 'RollDescriptions',
  difficulty: 'DifficultyResult',
} as const;

const inputDefinition = {
  deriveStats: 'CharacterDraft',
  resolveRoll: 'RollRequest',
  validateChoices: 'CharacterDraft',
  advanceCost: 'AdvanceRequest',
  migrate: 'MigrateRequest',
  describeRolls: 'RollDescriptionRequest',
  difficulty: 'DifficultyRequest',
} as const;

function readSource(directory: string, file: string): unknown {
  return JSON.parse(readFileSync(`${directory}/${file}`, 'utf8'));
}

describe('the v1 schema', () => {
  it.each(plugins.map((plugin) => [plugin.bundle.manifest.id, plugin] as const))(
    'accepts manifest, pack and golden cases of %s',
    (_, plugin) => {
      expect(schemaErrors('PluginManifest', readSource(plugin.directory, 'manifest.json'))).toEqual([]);
      expect(schemaErrors('PluginPack', readSource(plugin.directory, 'pack.json'))).toEqual([]);
      expect(schemaErrors('GoldenCases', plugin.golden)).toEqual([]);
    },
  );

  it.each(
    plugins
      .filter((plugin) => plugin.bundle.manifest.api.startsWith('1.'))
      .map((plugin) => [plugin.bundle.manifest.id, plugin] as const),
  )('accepts the inputs and outputs of the golden cases of %s', (_, plugin) => {
    for (const testCase of plugin.golden) {
      expect(schemaErrors(inputDefinition[testCase.operation], testCase.input), testCase.name).toEqual([]);
      if (testCase.expected !== undefined && testCase.operation !== 'advanceCost') {
        expect(schemaErrors(outputDefinition[testCase.operation], testCase.expected), testCase.name).toEqual([]);
      }
    }
  });

  it('rejects a choice written as text', () => {
    const entry = {
      id: 'dnd-2024:background:sage',
      type: 'background',
      name: { en: 'Sage' },
      choices: [{ id: 'equipment', type: 'text', text: 'Choose A or B' }],
    };

    expect(schemaErrors('Entry', entry)).not.toEqual([]);
  });

  it('rejects system specific fields outside data', () => {
    const entry = { id: 'dnd-2024:class:fighter', type: 'class', name: { en: 'Fighter' } };

    expect(schemaErrors('Entry', { ...entry, hitDie: 10 })).not.toEqual([]);
    expect(schemaErrors('Entry', { ...entry, data: { hitDie: 10 } })).toEqual([]);
  });

  it('rejects a pick without options or a filter', () => {
    const choice = { id: 'skills', type: 'pick', count: 2 };

    expect(schemaErrors('Choice', choice)).not.toEqual([]);
    expect(schemaErrors('Choice', { ...choice, from: { types: ['skill'] } })).toEqual([]);
  });

  it('rejects a manifest without German or with a bad version', () => {
    const manifest = readSource(plugins[0]!.directory, 'manifest.json') as Record<string, unknown>;

    expect(schemaErrors('PluginManifest', { ...manifest, languages: ['en'] })).not.toEqual([]);
    expect(schemaErrors('PluginManifest', { ...manifest, version: '1.0' })).not.toEqual([]);
    expect(schemaErrors('PluginManifest', { ...manifest, api: '1' })).not.toEqual([]);
  });

  it('rejects a float in derived stats and a roll result without dice', () => {
    expect(schemaErrors('DerivedStats', { values: { armorClass: 12.5 } })).not.toEqual([]);
    expect(schemaErrors('RollResult', { type: 'check', total: 3, outcome: null })).not.toEqual([]);
  });

  it('covers every choice, grant and roll type of the vocabulary', () => {
    const schema = JSON.parse(readFileSync(`${import.meta.dirname}/../schema/v1/system-api.schema.json`, 'utf8')) as {
      $defs: Record<string, { properties: { type: { enum: string[] } } }>;
    };

    expect(schema.$defs.Choice!.properties.type.enum).toEqual(['pick', 'assign', 'roll', 'table', 'budget']);
    expect(schema.$defs.Roll!.properties.type.enum).toEqual([
      'attack',
      'save',
      'check',
      'damage',
      'duality',
      'roll-under',
      'pool',
    ]);
    expect(schema.$defs.Grant!.properties.type.enum).toEqual(['entry', 'value', 'resource', 'currency', 'choice']);
  });
});
