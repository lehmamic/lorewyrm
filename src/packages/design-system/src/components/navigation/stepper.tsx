import { Check, TriangleAlert } from 'lucide-react';
import { VisuallyHidden } from 'radix-ui';
import type { ReactNode } from 'react';

import { Badge } from '../core/badge';
import { Tone } from '../core/tone';
import { StepState } from './step-state';
import { StepBox, StepButton, StepLabel, StepNumber, StepperItem, StepperList } from './stepper.styled';

export type StepperStep = {
  id: string;
  label: ReactNode;
  state: StepState;
  stateLabel?: string;
  // Shown as a pill, the state label says what it counts.
  count?: number;
};

const reachedStates: readonly StepState[] = [StepState.Done, StepState.Incomplete];

type StepperProps = {
  steps: StepperStep[];
  label: string;
  onStepClick?: (id: string) => void;
  canJump?: boolean;
};

export function Stepper({ steps, label, onStepClick, canJump = false }: StepperProps) {
  return (
    <StepperList aria-label={label}>
      {steps.map((step, index) => {
        const content = (
          <>
            <StepNumber $state={step.state} aria-hidden>
              {step.state === StepState.Done ? (
                <Check />
              ) : step.state === StepState.Incomplete ? (
                <TriangleAlert />
              ) : (
                index + 1
              )}
            </StepNumber>
            <StepLabel $state={step.state}>{step.label}</StepLabel>
            {step.count !== undefined && step.count > 0 && (
              <Badge tone={step.state === StepState.Incomplete ? Tone.Warning : Tone.Neutral} aria-hidden>
                {step.count}
              </Badge>
            )}
            {step.stateLabel && <VisuallyHidden.Root>{step.stateLabel}</VisuallyHidden.Root>}
          </>
        );

        const isReachable = canJump ? step.state !== StepState.Current : reachedStates.includes(step.state);
        const isClickable = isReachable && onStepClick;

        return (
          <StepperItem key={step.id} aria-current={step.state === StepState.Current ? 'step' : undefined}>
            {isClickable ? (
              <StepButton type="button" $state={step.state} onClick={() => onStepClick(step.id)}>
                {content}
              </StepButton>
            ) : (
              <StepBox $state={step.state}>{content}</StepBox>
            )}
          </StepperItem>
        );
      })}
    </StepperList>
  );
}
