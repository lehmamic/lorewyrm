import { LocalDateTime } from '@js-joda/core';
import { describe, expect, it } from 'vitest';

import { devSuffix, withPrerelease } from './dev-version.ts';

describe('devSuffix', () => {
  it('names the time to the second', () => {
    expect(devSuffix(LocalDateTime.of(2026, 1, 2, 3, 4, 5))).toBe('dev.20260102030405');
    expect(devSuffix()).toMatch(/^dev\.\d{14}$/);
  });
});

describe('withPrerelease', () => {
  it.each(['1.1.0', '1.1.0-beta.1', '1.1.0-rc-2.x'])('replaces the prerelease of %s', (version) => {
    expect(withPrerelease(version, 'dev.1')).toBe('1.1.0-dev.1');
  });
});
