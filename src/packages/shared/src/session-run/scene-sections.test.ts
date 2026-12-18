import { describe, expect, it } from 'vitest';

import { splitScene } from './scene-sections';

const empty = { readAloud: null, sequence: null, npcs: null, clues: null };

describe('splitScene', () => {
  it('finds nothing in an empty text', () => {
    expect(splitScene(' \n\n')).toEqual(empty);
  });

  it('keeps a text without any convention complete as the sequence', () => {
    const content = '## Arrival\n\nThe ship comes in.\n\n### Treasure\n\n- 20 gold';

    expect(splitScene(content)).toEqual({ ...empty, sequence: content });
  });

  it('splits a leading quote, clues and NPCs from the sequence', () => {
    const content = [
      '',
      '> Fog rolls in.',
      '> A bell rings.',
      '',
      '> Then silence.',
      '',
      '## Sequence',
      'They land.',
      '',
      '## Hinweise',
      '- The rope is cut',
      '### Where',
      'On the deck',
      '## NPCs:',
      'Vex waits.',
      '## After',
      '> Someone screams.',
    ].join('\n');

    expect(splitScene(content)).toEqual({
      readAloud: 'Fog rolls in.\nA bell rings.\n\nThen silence.',
      sequence: '## Sequence\nThey land.\n\n## After\n> Someone screams.',
      npcs: 'Vex waits.',
      clues: '- The rope is cut\n### Where\nOn the deck',
    });
  });

  it('ignores headings in code fences', () => {
    const content = '~~~\n## Clues\n```\n~~~\nText\n\n```inline```\n# **Clues** #\nA key';

    expect(splitScene(content)).toEqual({
      ...empty,
      sequence: '~~~\n## Clues\n```\n~~~\nText\n\n```inline```',
      clues: 'A key',
    });
  });

  it('ends a quote before a list and takes over a lazy line', () => {
    expect(splitScene('> Fog\nrolls in.\n- Roll initiative')).toEqual({
      ...empty,
      readAloud: 'Fog\nrolls in.',
      sequence: '- Roll initiative',
    });
  });

  it('merges two clue sections and gives every part the link definitions', () => {
    const { sequence, clues } = splitScene('A [map][m].\n# Clues\nOne\n# More\nTwo\n# Clue\nThree\n\n[m]: /map');

    expect(sequence).toBe('A [map][m].\n# More\nTwo\n\n[m]: /map');
    expect(clues).toBe('One\n\nThree\n\n[m]: /map');
  });
});
