import { Check, TriangleAlert } from 'lucide-react';
import { VisuallyHidden } from 'radix-ui';
import type { ReactNode } from 'react';

import { StepState } from './step-state';
import { StepBox, StepButton, StepLabel, StepNumber, StepperItem, StepperList } from './stepper.styled';

export type StepperStep = {
  id: string;
  label: ReactNode;
  state: StepState;
  stateLabel?: string;
};

const reachedStates: readonly StepState[] = [StepState.Done, StepState.Incomplete];

type StepperProps = {
  steps: StepperStep[];
  label: string;
  onStepClick?: (id: string) => void;
};

export function Stepper({ steps, label, onStepClick }: StepperProps) {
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
            {step.stateLabel && <VisuallyHidden.Root>{step.stateLabel}</VisuallyHidden.Root>}
          </>
        );

        const isClickable = reachedStates.includes(step.state) && onStepClick;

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
