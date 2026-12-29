import { useLingui } from '@lingui/react/macro';
import { Download, RefreshCw } from 'lucide-react';
import { useId, useState } from 'react';

import {
  Alert,
  Button,
  ButtonVariant,
  ControlSize,
  Heading,
  HeadingSize,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Text,
  TextColor,
  TextSize,
  Tone,
  useMediaQuery,
  viewport,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { useAppUpdatesState } from './app-stores-context';
import { NoticeBody } from './update-notice.styled';
import { useReload } from './use-reload';

export function UpdateNotice() {
  const { t } = useLingui();
  const { isReady, isReloading } = useAppUpdatesState();
  const reload = useReload();
  const isPhone = useMediaQuery(viewport.phone);
  const [refusal, setRefusal] = useState<string | null>(null);
  const headingId = useId();
  const label = t`Update`;

  return (
    <>
      <VisuallyHidden role="status">{isReady && t`A new version of Lorewyrm is ready.`}</VisuallyHidden>
      {isReady && (
        <Popover onOpenChange={() => setRefusal(null)}>
          <PopoverTrigger asChild>
            {isPhone ? (
              <IconButton label={label} icon={<Download aria-hidden />} tooltip={false} />
            ) : (
              <Button size={ControlSize.Small} iconStart={<Download aria-hidden />}>
                {label}
              </Button>
            )}
          </PopoverTrigger>
          <PopoverContent align="end" aria-labelledby={headingId}>
            <NoticeBody>
              <Heading level={2} size={HeadingSize.Small} id={headingId}>
                {t`A new version is ready`}
              </Heading>
              <Text size={TextSize.Small} color={TextColor.Muted}>
                {t`Reload to use it. Or just go on: the next time you open Lorewyrm it is there.`}
              </Text>
              {refusal && <Alert tone={Tone.Warning} description={refusal} />}
              <Button
                variant={ButtonVariant.Primary}
                iconStart={<RefreshCw aria-hidden />}
                isLoading={isReloading}
                onClick={() => setRefusal(reload())}
              >
                {t`Reload`}
              </Button>
            </NoticeBody>
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}
