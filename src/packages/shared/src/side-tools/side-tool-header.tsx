import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

import { ControlSize, IconButton, ToolPanelHeader, ToolPanelTitle } from '@lorewyrm/design-system';

import { useSideToolFrame } from './side-tool-frame';
import { useSideTools } from './side-tools-context';

type StepButtonProps = { label: string; icon: ReactNode; onStep: (() => void) | null };

function StepButton({ label, icon, onStep }: StepButtonProps) {
  return (
    <IconButton label={label} icon={icon} size={ControlSize.Small} disabled={!onStep} onClick={() => onStep?.()} />
  );
}

export function SideToolHeader({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  const { t } = useLingui();
  const { goBack, goForward, close: closeFrame } = useSideToolFrame();
  const { isSheet, close } = useSideTools();
  const start = (goBack !== undefined || goForward !== undefined) && (
    <>
      {goBack !== undefined && <StepButton label={t`Back`} icon={<ArrowLeft aria-hidden />} onStep={goBack} />}
      {goForward !== undefined && (
        <StepButton label={t`Forward`} icon={<ArrowRight aria-hidden />} onStep={goForward} />
      )}
    </>
  );

  return (
    <ToolPanelHeader
      start={start}
      actions={actions}
      closeLabel={t`Close`}
      onClose={closeFrame ?? (isSheet ? undefined : close)}
    >
      <ToolPanelTitle>{title}</ToolPanelTitle>
    </ToolPanelHeader>
  );
}
