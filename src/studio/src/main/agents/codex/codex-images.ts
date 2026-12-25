import { constants } from 'node:fs';
import { lstat, open, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { AgentFailure } from '../../../preload/agent-api';
import type { ImageMaker } from '../agent-adapter';
import { failedReply } from '../job-failure';
import { textOf } from '../json-fields';
import { isSessionId } from '../session-folders';
import { eventsOf, failurePatterns, hasFailedTurn, lastMessageOf, problemsOf } from './codex-events';

export const maximumPictureBytes = 20 * 1024 * 1024;

const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Neither exists on Windows, where Codex cannot make pictures
const openFlags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);

const threadIn = (out: string): string =>
  textOf(eventsOf(out).find(({ type }) => type === 'thread.started')?.thread_id);

const isRealFolder = (path: string) =>
  lstat(path).then(
    (entry) => entry.isDirectory(),
    () => false,
  );

async function folderOfThread(loginHome: string, out: string): Promise<string | null> {
  const thread = threadIn(out);
  const pictures = join(loginHome, 'generated_images');
  const folder = join(pictures, thread);
  const isThere = isSessionId(thread) && (await isRealFolder(pictures)) && (await isRealFolder(folder));
  return isThere ? folder : null;
}

async function readPicture(file: string): Promise<Uint8Array | null> {
  const handle = await open(file, openFlags);
  try {
    const { size } = await handle.stat();
    if (size > maximumPictureBytes) {
      return null;
    }
    const picture = await handle.readFile();
    return picture.subarray(0, pngSignature.length).equals(pngSignature) ? new Uint8Array(picture) : null;
  } finally {
    await handle.close();
  }
}

async function findPicture(folder: string): Promise<Uint8Array | null> {
  const entries = await readdir(folder, { withFileTypes: true });
  for (const entry of entries.filter((candidate) => candidate.isFile() && candidate.name.endsWith('.png'))) {
    const picture = await readPicture(join(folder, entry.name));
    if (picture) {
      return picture;
    }
  }
  return null;
}

export function createCodexImageMaker(loginHome: string, launch: ImageMaker['launch']): ImageMaker {
  return {
    launch,
    async read({ code, out, error }) {
      const folder = await folderOfThread(loginHome, out);
      const image = folder ? await findPicture(folder) : null;
      if (image) {
        return { image, failure: null };
      }
      const events = eventsOf(out);
      // Codex tells a used up picture quota only to the model, so its answer is searched as well
      const message = [...problemsOf(events), error, lastMessageOf(events)].join('\n');
      const failure = failedReply(message, failurePatterns).failure ?? AgentFailure.Failed;
      const hasEnded = code === 0 && !hasFailedTurn(events);
      return { image: null, failure: failure === AgentFailure.Failed && hasEnded ? AgentFailure.NoImage : failure };
    },
    async clear({ out }) {
      const folder = await folderOfThread(loginHome, out);
      if (folder) {
        await rm(folder, { recursive: true, force: true, maxRetries: 3 });
      }
    },
  };
}
