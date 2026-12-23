import { useLingui } from '@lingui/react/macro';
import { Download } from 'lucide-react';
import { useId, useState } from 'react';

import {
  Alert,
  Button,
  ControlSize,
  Heading,
  HeadingSize,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Text,
  TextColor,
  TextSize,
  Tone,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { UpdateState } from '../../../preload/update-api';
import { InstallUpdateButton } from './install-update-button';
import { NoticeBody } from './update-notice.styled';
import type { UpdateRefusal } from './update-store';
import { useUpdateState } from './update-store-context';
import { useRefusalText } from './use-install-update';

export function UpdateNotice() {
  const { t } = useLingui();
  const { view } = useUpdateState();
  const refusalText = useRefusalText();
  const [refusal, setRefusal] = useState<UpdateRefusal | null>(null);
  const headingId = useId();
  const version = view?.status.state === UpdateState.Ready ? view.status.version : undefined;

  return (
    <>
      <VisuallyHidden role="status">{version && t`Version ${version} is ready to install.`}</VisuallyHidden>
      {version && (
        <Popover onOpenChange={() => setRefusal(null)}>
          <PopoverTrigger asChild>
            <Button size={ControlSize.Small} iconStart={<Download aria-hidden />}>
              {t`Update`}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" aria-labelledby={headingId}>
            <NoticeBody>
              <Heading level={2} size={HeadingSize.Small} id={headingId}>
                {t`Version ${version} is ready`}
              </Heading>
              <Text size={TextSize.Small} color={TextColor.Muted}>
                {t`The Studio closes and opens again with the new version. Or just go on: the update is also installed when you quit.`}
              </Text>
              {refusal && <Alert tone={Tone.Warning} description={refusalText(refusal)} />}
              <InstallUpdateButton onRefusal={setRefusal} />
            </NoticeBody>
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}
