import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';
import { createPath } from 'react-router';

import { useCopyLink } from '../platform/use-copy-link';
import { useRouterLocation } from './use-router-location';

export function useCopyPageLink() {
  const { t } = useLingui();
  const copyLink = useCopyLink();
  const readLocation = useRouterLocation();

  return useCallback(() => copyLink(createPath(readLocation() ?? {}), t`Link copied`), [copyLink, readLocation, t]);
}
