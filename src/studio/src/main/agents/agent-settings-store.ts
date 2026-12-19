import type { AgentSettings } from '../../preload/agent-api';
import { cleanAgentSettings } from './agent-settings';
import { readJsonFile, writePrivateFile } from './json-file';

export class AgentSettingsStore {
  private settings: AgentSettings[] = cleanAgentSettings(null);

  constructor(private readonly file: string) {}

  current(): AgentSettings[] {
    return this.settings;
  }

  async load(): Promise<void> {
    this.settings = cleanAgentSettings(await readJsonFile(this.file));
  }

  async save(value: unknown): Promise<void> {
    this.settings = cleanAgentSettings(value);
    await writePrivateFile(this.file, JSON.stringify(this.settings, null, 2));
  }
}
