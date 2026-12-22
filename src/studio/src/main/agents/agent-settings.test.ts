import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { AgentId, AgentState } from '../../preload/agent-api';
import { chooseAgent, cleanAgentSettings, isModelName, noAccess } from './agent-settings';
import { AgentSettingsStore } from './agent-settings-store';
import { isOlderThan } from './agent-version';
import { temporaryFolder } from './test-dependencies';

describe('cleanAgentSettings', () => {
  it('keeps the order, drops unknown values and adds missing agents', () => {
    const settings = cleanAgentSettings([
      { id: 'codex', isEnabled: false, model: 'gpt-6-luna; rm -rf', effort: 'high' },
      { id: 'codex', isEnabled: true },
      { id: 'gemini' },
      null,
      { id: 'claude', model: 'sonnet[1m]', effort: 'extreme' },
    ]);

    expect(settings).toEqual([
      { id: 'codex', isEnabled: false, effort: 'high', ...noAccess },
      { id: 'claude', isEnabled: true, model: 'sonnet[1m]', ...noAccess },
      { id: 'antigravity', isEnabled: true, ...noAccess },
    ]);
  });

  it('keeps valid access and switches everything else off', () => {
    const [claude, codex] = cleanAgentSettings([
      { id: 'claude', files: 'read', hasWeb: true },
      { id: 'codex', files: 'everything', hasWeb: 'yes' },
    ]);

    expect(claude).toMatchObject({ files: 'read', hasWeb: true });
    expect(codex).toMatchObject(noAccess);
  });

  it.each(['--help', 'a b', '', 'x'.repeat(61), 7])('refuses the model name %s', (name) => {
    expect(isModelName(name)).toBe(false);
  });
});

describe('chooseAgent', () => {
  it('takes the first agent that is enabled, ready and suitable', () => {
    const settings = cleanAgentSettings([{ id: 'codex', isEnabled: false }]);
    const ready = () => AgentState.Ready;

    expect(chooseAgent(settings, ready)).toBe(AgentId.Claude);
    expect(chooseAgent(settings, ready, (id) => id !== AgentId.Claude)).toBe(AgentId.Antigravity);
    expect(chooseAgent(settings, () => AgentState.LoggedOut)).toBeNull();
  });
});

describe('AgentSettingsStore', () => {
  it('survives a restart and a broken file', async () => {
    const file = join(await temporaryFolder(), 'agents', 'settings.json');
    await new AgentSettingsStore(file).save([{ id: 'antigravity', isEnabled: true }]);

    const store = new AgentSettingsStore(file);
    await store.load();
    expect(store.current()[0]?.id).toBe('antigravity');

    await writeFile(file, '{');
    await store.load();
    expect(store.current()[0]?.id).toBe('claude');
  });
});

describe('isOlderThan', () => {
  it.each([
    ['2.1.9', '2.1.38', true],
    ['2.1.38', '2.1.38', false],
    ['3.0.0', '2.1.38', false],
    ['unknown', '2.1.38', false],
  ])('compares %s with %s', (version, minimum, expected) => {
    expect(isOlderThan(version, minimum)).toBe(expected);
  });
});
