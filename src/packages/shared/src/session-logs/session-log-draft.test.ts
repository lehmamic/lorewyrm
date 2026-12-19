import { describe, expect, it } from 'vitest';

import { createSessionLogDraft } from './session-log-draft';

const labels = { scenes: 'Scenes', pathNotes: 'Notes on the way', liveNotes: 'Live notes' };
const scene = (sceneName: string | null) => ({ sceneName, note: null });
const note = (text: string) => ({ sceneName: null, note: text });

describe('createSessionLogDraft', () => {
  it('lists the played scenes in order and keeps every note in the secret part', () => {
    const draft = createSessionLogDraft(
      {
        path: [
          note('Late start'),
          scene('The gate'),
          note('They bribed the guard'),
          scene('The vault'),
          scene('The gate'),
        ],
        notes: ' The baron lies. ',
      },
      labels,
    );

    expect(draft.text).toBe('## Scenes\n\n- The gate\n- The vault\n- The gate');
    expect(draft.secret).toBe(
      '## Notes on the way\n\n- Late start\n- The gate: They bribed the guard\n\n## Live notes\n\nThe baron lies.',
    );
  });

  it('leaves out a deleted scene without a name but keeps its note', () => {
    const draft = createSessionLogDraft(
      { path: [scene('The gate'), scene(null), note('One\nTwo')], notes: '' },
      labels,
    );

    expect(draft).toEqual({ text: '## Scenes\n\n- The gate', secret: '## Notes on the way\n\n- One\n  Two' });
  });

  it('is empty for a session that was not run', () => {
    expect(createSessionLogDraft({ path: [], notes: '  ' }, labels)).toEqual({ text: '', secret: '' });
  });
});
