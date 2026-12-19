import { Instant } from '@js-joda/core';

import { UpdateChannel, updateChannels } from '../../preload/update-api';
import { readJsonFile, writePrivateFile } from '../agents/json-file';

export type UpdateSettings = { isAutomatic: boolean; channel: UpdateChannel; lastCheck: string | null };

export const isUpdateChannel = (value: unknown): value is UpdateChannel =>
  updateChannels.includes(value as UpdateChannel);

function cleanInstant(value: unknown): string | null {
  try {
    return typeof value === 'string' ? Instant.parse(value).toString() : null;
  } catch {
    return null;
  }
}

const channelOf = (version: string) => (version.includes('-') ? UpdateChannel.Test : UpdateChannel.Stable);

export class UpdateSettingsStore {
  private settings: UpdateSettings;
  private last: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly file: string,
    version: string,
  ) {
    this.settings = { isAutomatic: true, channel: channelOf(version), lastCheck: null };
  }

  current(): UpdateSettings {
    return this.settings;
  }

  async load(): Promise<void> {
    const stored = (await readJsonFile(this.file)) as Partial<Record<keyof UpdateSettings, unknown>> | null;
    const { isAutomatic, channel, lastCheck } = stored ?? {};
    this.settings = {
      isAutomatic: typeof isAutomatic === 'boolean' ? isAutomatic : this.settings.isAutomatic,
      channel: isUpdateChannel(channel) ? channel : this.settings.channel,
      lastCheck: cleanInstant(lastCheck),
    };
    // The channel of the first start must stay when the finished version follows a test version
    if (!isUpdateChannel(channel)) {
      await this.change({});
    }
  }

  change(changes: Partial<UpdateSettings>): Promise<void> {
    const run = this.last.then(async () => {
      const next = { ...this.settings, ...changes };
      await writePrivateFile(this.file, JSON.stringify(next, null, 2));
      this.settings = next;
    });
    this.last = run.catch(() => undefined);
    return run;
  }
}
