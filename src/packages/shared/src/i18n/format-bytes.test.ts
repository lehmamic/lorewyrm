import { expect, it } from 'vitest';

import { formatBytes } from './format-bytes';

it.each([
  [0, '0 byte'],
  [999, '999 byte'],
  [1_000, '1 kB'],
  [2_450_000, '2.5 MB'],
  [5_000_000_000_000, '5,000 GB'],
])('formats %d bytes', (bytes, expected) => {
  expect(formatBytes(bytes, 'en')).toBe(expected);
});
