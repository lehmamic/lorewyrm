import { describe, expect, it } from 'vitest';

import { planSmoke, readSmokeReport } from './smoke-tests.ts';

const spec = (title: string, status: string, results: object[] = [{ errors: [], attachments: [] }]) => ({
  title,
  ok: status === 'expected',
  file: 'web.smoke.ts',
  line: 7,
  tests: [{ projectName: 'web', status, results }],
});

describe('readSmokeReport', () => {
  it('counts nested tests and names where a failure is, why and its trace', () => {
    const failed = spec('breaks', 'unexpected', [
      { errors: [{ message: '\u001B[31mno h1\u001B[39m' }], attachments: [{ name: 'trace', path: '/t.zip' }] },
    ]);
    const suites = [
      {
        file: 'web.smoke.ts',
        specs: [spec('works', 'expected')],
        suites: [{ file: 'web.smoke.ts', specs: [failed, spec('waits', 'skipped')] }],
      },
    ];
    expect(readSmokeReport({ suites, errors: [] } as never)).toEqual({
      passed: 1,
      skipped: 1,
      problems: [],
      failures: [{ project: 'web', test: 'breaks', at: 'smoke/web.smoke.ts:7', error: 'no h1', trace: '/t.zip' }],
    });
  });

  it('reports a problem outside of the tests', () => {
    expect(readSmokeReport({ suites: [], errors: [{ message: 'no build' }] }).problems).toEqual(['no build']);
  });
});

describe('planSmoke', () => {
  it('takes the text of --only literally', () => {
    const { test } = planSmoke(['studio'], 'a (b)');
    expect(test).toContain('--project=studio');
    expect(new RegExp(test.at(-1)!).test('x a (b) y')).toBe(true);
  });
});
