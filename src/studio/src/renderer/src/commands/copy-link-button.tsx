import { useLingui } from '@lingui/react/macro';
import { Link } from 'lucide-react';

import { IconButton } from '@lorewyrm/design-system';
import { useCopyPageLink } from '@lorewyrm/shared';

export function CopyLinkButton() {
  const { t } = useLingui();
  const copyPageLink = useCopyPageLink();

  return <IconButton label={t`Copy link`} icon={<Link aria-hidden />} onClick={() => void copyPageLink()} />;
}
