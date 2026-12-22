import { usePlatform } from '../platform/platform-context';
import { useUserPreferences } from '../preferences/user-preferences-context';

export function useStudioDownload() {
  const { studioDownloadUrl } = usePlatform();
  const { isStudioHintVisible, dismissStudioHint } = useUserPreferences();

  return { url: studioDownloadUrl, isHintVisible: isStudioHintVisible, dismissHint: dismissStudioHint };
}
