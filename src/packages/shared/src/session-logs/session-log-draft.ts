export type SessionLogDraftSource = {
  readonly path: readonly { readonly sceneName?: string | null; readonly note?: string | null }[];
  readonly notes: string;
};

export type SessionLogDraftLabels = { scenes: string; pathNotes: string; liveNotes: string };

const section = (heading: string, content: string) => (content ? `## ${heading}\n\n${content}` : '');

const indented = (text: string) => text.trim().replaceAll(/\n/g, '\n  ');

export function createSessionLogDraft(
  { path, notes }: SessionLogDraftSource,
  labels: SessionLogDraftLabels,
): { text: string; secret: string } {
  const scenes: string[] = [];
  const pathNotes: string[] = [];
  let currentScene: string | null = null;

  for (const { sceneName, note } of path) {
    if (note) {
      pathNotes.push(currentScene ? `- ${currentScene}: ${indented(note)}` : `- ${indented(note)}`);
    } else {
      currentScene = sceneName ?? null;
      if (sceneName) {
        scenes.push(`- ${sceneName}`);
      }
    }
  }

  return {
    text: section(labels.scenes, scenes.join('\n')),
    secret: [section(labels.pathNotes, pathNotes.join('\n')), section(labels.liveNotes, notes.trim())]
      .filter(Boolean)
      .join('\n\n'),
  };
}
