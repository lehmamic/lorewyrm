import { describe, expect, it } from 'vitest';

import { defaultImageUrl } from './image-url-context';

describe('defaultImageUrl', () => {
  it('adds the campaign only when there is one', () => {
    expect(defaultImageUrl('image')).toBe('/images/image');
    expect(defaultImageUrl('image', null)).toBe('/images/image');
    expect(defaultImageUrl('image', 'campaign')).toBe('/images/image?campaignId=campaign');
  });
});
