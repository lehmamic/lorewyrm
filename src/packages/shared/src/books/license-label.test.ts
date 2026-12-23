import { describe, expect, it } from 'vitest';

import { licenseLabel } from './license-label';

describe('licenseLabel', () => {
  it.each([
    ['CC-BY-4.0', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
    ['CC-BY-SA-4.0', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
  ])('names and links %s', (license, label, url) => {
    expect(licenseLabel(license)).toEqual({ label, url });
  });

  it.each(['OGL-1.0a', 'toString'])('shows the unknown license %s as it is', (license) => {
    expect(licenseLabel(license)).toEqual({ label: license, url: null });
  });
});
