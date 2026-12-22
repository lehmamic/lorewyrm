import { useLingui } from '@lingui/react/macro';
import { AppWindowMac, Download } from 'lucide-react';

import { Banner, Button, ButtonVariant } from '@lorewyrm/design-system';

import { useStudioDownload } from './use-studio-download';

export function StudioDownloadBanner({ onDismissed }: { onDismissed: () => void }) {
  const { t } = useLingui();
  const { url, isHintVisible, dismissHint } = useStudioDownload();

  if (!url || !isHintVisible) {
    return null;
  }

  const dismiss = () => {
    dismissHint();
    onDismissed();
  };

  return (
    <Banner
      icon={<AppWindowMac />}
      title={t`Lorewyrm Studio for Mac`}
      description={t`Work with local AI agents such as Claude Code right next to your campaign.`}
      action={
        <Button asChild variant={ButtonVariant.Primary} iconStart={<Download aria-hidden />}>
          <a href={url} target="_blank" rel="noopener noreferrer" onClick={dismiss}>
            {t`Download for Mac`}
          </a>
        </Button>
      }
      onDismiss={dismiss}
      dismissLabel={t`Close`}
    />
  );
}
