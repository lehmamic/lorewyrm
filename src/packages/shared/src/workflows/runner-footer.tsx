import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { Ref } from 'react';

import { AppThemeScope, Button, ButtonVariant } from '@lorewyrm/design-system';

import { SaveStatus } from './use-workflow-draft';
import { WizardFooterEnd } from './wizard.styled';
import { RunnerFooter, SaveText } from './workflow-runner.styled';

type RunnerFooterProps = {
  status: SaveStatus;
  isRefused: boolean;
  isFinishing: boolean;
  finishButtonRef: Ref<HTMLButtonElement>;
  onBack: (() => void) | undefined;
  onNext: (() => void) | undefined;
  onFinish: () => void;
};

export function RunnerButtons(props: RunnerFooterProps) {
  const { status, isRefused, isFinishing, finishButtonRef, onBack, onNext, onFinish } = props;
  const { t } = useLingui();
  const saveTexts: Record<SaveStatus, string> = {
    idle: '',
    saving: t`Saving…`,
    saved: t`Saved`,
    failed: isRefused ? t`Could not save.` : t`Could not save. Your input is kept and saved with the next change.`,
  };

  return (
    <RunnerFooter>
      <div>
        {onBack && (
          <AppThemeScope>
            <Button variant={ButtonVariant.Ghost} iconStart={<ArrowLeft aria-hidden />} onClick={onBack}>
              {t`Back`}
            </Button>
          </AppThemeScope>
        )}
      </div>
      <WizardFooterEnd>
        <SaveText $hasFailed={status === SaveStatus.Failed} role="status">
          {saveTexts[status]}
        </SaveText>
        <AppThemeScope>
          <Button
            ref={finishButtonRef}
            variant={ButtonVariant.Primary}
            iconStart={onNext ? undefined : <Check aria-hidden />}
            iconEnd={onNext ? <ArrowRight aria-hidden /> : undefined}
            isLoading={isFinishing}
            onClick={onNext ?? onFinish}
          >
            {onNext ? t`Next` : t`Finish`}
          </Button>
        </AppThemeScope>
      </WizardFooterEnd>
    </RunnerFooter>
  );
}
