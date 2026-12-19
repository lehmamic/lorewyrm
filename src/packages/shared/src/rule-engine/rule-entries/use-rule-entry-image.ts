import { useCallback } from 'react';

import { useImageUrl } from '../../images/image-url-context';
import type { RuleEntryImage } from './rule-entry';

export function useRuleEntryImage(): (image: RuleEntryImage | undefined) => string | undefined {
  const imageUrl = useImageUrl();

  return useCallback(
    (image) => (image?.id ? imageUrl(image.id, image.campaignId) : (image?.url ?? undefined)),
    [imageUrl],
  );
}
