import { describe, expect, it } from 'vitest';

import { parsePerson } from './issuer.ts';
import { listJourneys, readJourney } from './journeys.ts';
import { parseSteps } from './steps.ts';
import { parseSurface } from './surface.ts';

describe('the feature map', () => {
  it.each(listJourneys())('%s has only steps and people that exist', (feature) => {
    for (const { person, on, script } of readJourney(feature)) {
      expect(() => parseSurface(on ?? 'web')).not.toThrow();
      expect(() => parsePerson(person)).not.toThrow();
      expect(() => parseSteps(script, parseSurface(on ?? 'web'))).not.toThrow();
      expect(() => parseSteps(script, parseSurface(on ?? 'studio')), 'with --on studio').not.toThrow();
    }
  });

  it('names the journeys that exist when one is missing', () => {
    expect(() => readJourney('nothing')).toThrow(
      expect.objectContaining({ next: expect.stringContaining('create-campaign') }),
    );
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
    ['click "Save"', /names no element/],
    ['click text', /needs the text/],
    ['fill textbox', /missing its last value/],
    ['text text "Saved"', /needs the text/],
    ['text h1', /missing what to expect/],
    ['url', /missing what to expect/],
    ['click button "Save" "twice"', /Not understood at the end/],
    ['reload now', /Not understood at the end/],
    ['size wide 900', /size <width> <height>/],
    ['shot ../escape', /letters, digits/],
    ['trace stop', /missing its last value/],
    ['trace pause', /neither start nor stop.*trace stop <name>/],
  ])('refuses "%s"', (line, message) => {
    expect(() => parseSteps(line)).toThrow(message);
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
