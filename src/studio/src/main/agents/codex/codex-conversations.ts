import { open, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

import { listOf, objectOf, parseObject, textOf } from '../json-fields';

const rolloutFile = /^rollout-.+-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.jsonl$/;
const headBytes = 1024 * 1024;

export const sessionMark = (sessionId: string): string => `Session of Lorewyrm Studio: ${sessionId}`;

async function readHead(file: string): Promise<string> {
  const handle = await open(file);
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(headBytes), 0, headBytes, 0);
    return buffer.toString('utf8', 0, bytesRead);
  } finally {
    await handle.close();
  }
}

async function belongsTo(file: string, sessionId: string): Promise<boolean> {
  const lines = (await readHead(file).catch(() => '')).split('\n').map((line) => objectOf(parseObject(line)));
  const { source } = objectOf(lines.find(({ type }) => type === 'session_meta')?.payload);
  // The conversations of helpers carry the same instructions, but their source is an object
  return (
    typeof source === 'string' &&
    lines.some(({ type, payload }) => {
      const { role, content } = objectOf(payload);
      return (
        type === 'response_item' &&
        role === 'developer' &&
        listOf(content).some(({ text }) => textOf(text).includes(sessionMark(sessionId)))
      );
    })
  );
}

export async function findConversation(codexHome: string, sessionId: string): Promise<string | null> {
  const root = join(codexHome, 'sessions');
  const names = await readdir(root, { recursive: true }).catch(() => []);
  const rollouts = await Promise.all(
    names.flatMap((name) => {
      const id = rolloutFile.exec(name.split(/[\\/]/).at(-1) ?? '')?.[1];
      const file = join(root, name);
      const changedAt = () =>
        stat(file).then(
          ({ mtimeMs }) => mtimeMs,
          () => 0,
        );
      return id ? [changedAt().then((time) => ({ id, file, time }))] : [];
    }),
  );
  for (const { id, file } of rollouts.sort((one, other) => other.time - one.time)) {
    if (await belongsTo(file, sessionId)) {
      return id;
    }
  }
  return null;
}
