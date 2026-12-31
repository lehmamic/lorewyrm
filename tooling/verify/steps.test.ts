import { describe, expect, it } from 'vitest';

import { parsePerson } from './issuer.ts';
import { findMapProblems, listJourneys, parseBlocks, readJourney, readMapProblems } from './journeys.ts';
import { parseSteps } from './steps.ts';
import { parseSurface, parseUpdate } from './surface.ts';

describe('the feature map', () => {
  it.each(listJourneys())('%s has only steps and people that exist', (feature) => {
    for (const { person, on, update, script } of readJourney(feature)) {
      expect(() => parseSurface(on ?? 'web')).not.toThrow();
      expect(() => parseUpdate(update, parseSurface(on ?? 'web'))).not.toThrow();
      expect(() => parsePerson(person)).not.toThrow();
      expect(() => parseSteps(script, parseSurface(on ?? 'web'))).not.toThrow();
      expect(() => parseSteps(script, parseSurface(on ?? 'studio')), 'with --on studio').not.toThrow();
    }
  });

  it('has four sections in every file and one numbered row for it in the index', () => {
    expect(readMapProblems()).toEqual([]);
  });

  it('names a wrong number, a missing row, a dead row and a wrong section', () => {
    const sections = ['Sub-features', 'How to get to it (user POV)', 'Driving it with verify.ts', 'Gotchas'];
    const file = sections.map((title) => `## ${title}\n`).join('\n');
    const index = '| 1 | [Sail](sail.md) | |\n| 1 | [Gone](gone.md) | |\n';
    const features = new Map([
      ['sail', `${file}\n\`\`\`sh\n## no heading\n\`\`\`\n`],
      ['row', `${file}\n## More\n`],
    ]);

    expect(findMapProblems(index, features)).toEqual([
      'README.md: gone has the number 1. Number the features 1, 2, 3 without a gap.',
      'README.md: list row.md exactly once.',
      'README.md: gone.md does not exist. Remove its row.',
      expect.stringMatching(/^row\.md: use exactly the sections /),
    ]);
    expect(findMapProblems('| 1 | [Sail](sail.md) | |', new Map([['sail', file]]))).toEqual([]);
  });

  it('names the journeys that exist when one is missing', () => {
    expect(() => readJourney('nothing')).toThrow(
      expect.objectContaining({ next: expect.stringContaining('create-campaign') }),
    );
  });
});

describe('a steps block', () => {
  const block = (head: string) => parseBlocks(`Text\n\n\`\`\`steps${head}\nsignin\n\`\`\`\n`, 'features/x.md');

  it('says who, and may say on which surface and with which update', () => {
    expect(block(' gm')).toEqual([{ person: 'gm', script: 'signin\n' }]);
    expect(block(' gm on studio with update 9.9.0')).toEqual([
      { person: 'gm', on: 'studio', update: '9.9.0', script: 'signin\n' },
    ]);
  });

  it.each([' gm on studio wiht update 9.9.0', ' gm on studio with update', ' gm studio', ''])(
    'with the head "%s" is an error and not skipped',
    (head) => {
      expect(() => block(head)).toThrow(
        expect.objectContaining({
          message: expect.stringContaining(`features/x.md has a block head that cannot be read`),
          next: expect.stringContaining('with update <version>'),
        }),
      );
    },
  );
});

describe('an update', () => {
  it('is a version and only for the Studio', () => {
    expect(parseUpdate('9.9.0', 'studio')).toBe('9.9.0');
    expect(parseUpdate('2.0.0-next.1', 'studio')).toBe('2.0.0-next.1');
    expect(parseUpdate(undefined, 'web')).toBeUndefined();
    expect(() => parseUpdate('9.9.0', 'web')).toThrow(expect.objectContaining({ exitCode: 2 }));
    expect(() => parseUpdate('none', 'studio')).toThrow(/not a version/);
  });
});

describe('parseSteps', () => {
  it('skips comments and empty lines', () => {
    expect(parseSteps('# why\n\n  signin\n').map(({ line }) => line)).toEqual(['signin']);
  });

  it.each([
    ['clik button "Save"', /Unknown step "clik"/],
    ['toString', /Unknown step/],
    ['click', /names no element/],
    ['picture region', /missing its last value|missing what to expect/],
    ['drag button "One" to button "Two"', /"onto" and a second element, or "by"/],
    ['drag button "One" by left 0', /"by" needs two numbers/],
    ['hold button "One" onto button "Two"', /needs "by" and two numbers/],
    ['hold button "One" by 0 down', /"by" needs two numbers/],
    ['drop button "One"', /Not understood at the end/],
    ['click "Save"', /names no element/],
    ['click text', /needs the text/],
    ['fill textbox', /missing its last value/],
    ['fill-times textbox "Notes" many "x"', /repetitions is a whole number above 0/],
    ['fill-times textbox 3', /missing its last value/],
    ['text text "Saved"', /needs the text/],
    ['text h1', /missing what to expect/],
    ['url', /missing what to expect/],
    ['click button "Save" "twice"', /Not understood at the end/],
    ['reload now', /Not understood at the end/],
    ['size wide 900', /size <width> <height>/],
    ['shot ../escape', /letters, digits/],
    ['trace stop', /missing its last value/],
    ['trace pause', /neither start nor stop.*trace stop <name>/],
    ['page', /missing its last value.*page <path>/],
    ['page / /characters', /Not understood at the end/],
    ['paper two', /whole number.*paper \[<pages> \[A4\|Letter\]\]/],
    ['paper 0', /whole number/],
    ['paper 1 2', /The paper is A4 or Letter, not "2"/],
    ['paper 1 a4', /The paper is A4 or Letter, not "a4"/],
    ['paper A4', /whole number/],
    ['paper 1 A4 Letter', /Not understood at the end/],
    ['offline now', /Not understood at the end/],
  ])('refuses "%s"', (line, message) => {
    expect(() => parseSteps(line)).toThrow(message);
  });

  it('takes a number of pages and a paper size', () => {
    expect(parseSteps('paper\npaper 2\npaper 2 A4\npaper 1 Letter')).toHaveLength(4);
  });

  it('goes on after a failed page and after no other step', () => {
    const steps = parseSteps('page /\npaper\npaper 2\noffline\nonline');
    expect(steps.map(({ goesOn }) => goesOn)).toEqual([true, undefined, undefined, undefined, undefined]);
  });

  it('reports every problem at once and says that nothing was run', () => {
    expect(() => parseSteps('signin\nclik button "A"\nshot a/b')).toThrow(
      expect.objectContaining({
        message: expect.stringMatching(/clik[\s\S]*shot a\/b/),
        next: expect.stringContaining('Nothing was run'),
      }),
    );
  });

  it('refuses a mail in the Studio, where its link does not open', () => {
    expect(() => parseSteps('mail "Hello"', 'studio')).toThrow(/--on web/);
    expect(() => parseSteps('agent current_view')).toThrow(/--on studio/);
  });

  it('refuses a script without a step', () => {
    expect(() => parseSteps('# nothing')).toThrow(/no step/);
  });
});
