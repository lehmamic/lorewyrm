import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  DescriptionDetails,
  DescriptionItem,
  DescriptionListLayout,
  DescriptionTerm,
  Heading,
  HeadingSize,
  Text,
  TextColor,
} from '@lorewyrm/design-system';
import type { WorkflowStep } from '@lorewyrm/plugin-api';

import type { StepOptionsState } from '../use-step-options';
import { entryName } from './selection-text';
import { SummaryHeader, SummaryLines, SummarySection } from './step-summary.styled';
import {
  alreadyOwned,
  choiceLines,
  fieldLines,
  ownedNames,
  shownChoices,
  type SummaryContext,
  type SummaryLine,
  valueLines,
} from './summary-lines';

const shownTextLines = 3;
const kindsAskingThePlugin: readonly WorkflowStep['kind'][] = ['select-entry', 'choices', 'equipment'];

type StepSummaryProps = {
  step: WorkflowStep;
  options: StepOptionsState;
  context: SummaryContext;
  onChange: () => void;
};

export function StepSummary({ step, options, context, onChange }: StepSummaryProps) {
  const { t } = useLingui();
  const headingId = useId();
  const { find, localize } = context;
  const label = localize(step.label);
  const gains = options.options.gains ?? [];
  const items = step.kind === 'equipment' ? ownedNames(step, context) : '';
  const selected = step.kind === 'select-entry' ? ownedNames(step, context) : '';
  const lines: SummaryLine[] = [
    ...choiceLines(step, options, context),
    ...(step.kind === 'values' ? valueLines(step, context) : []),
    ...(step.kind === 'text' ? fieldLines(step, context) : []),
    ...(items ? [{ id: 'items', label: t`More equipment`, text: items }] : []),
    ...(gains.length > 0
      ? [
          {
            id: 'gains',
            label: t`What you gain`,
            text: gains.map((id) => entryName(id, find, localize)).join(', '),
          },
        ]
      : []),
  ];

  const isIncomplete = options.hasFailed && kindsAskingThePlugin.includes(step.kind);
  const isEmpty = !selected && lines.length === 0;
  const owned = alreadyOwned(step, options, context);
  const shownLines = owned ? [...lines, { id: 'owned', label: t`Already yours`, text: owned }] : lines;
  const emptyText = () =>
    step.kind === 'choices' && shownChoices(step, options, context).length === 0
      ? t`There is nothing to choose here.`
      : t`Nothing chosen`;

  return (
    <SummarySection aria-labelledby={headingId}>
      <SummaryHeader>
        <Heading level={3} size={HeadingSize.Small} id={headingId}>
          {label}
        </Heading>
        <Button
          variant={ButtonVariant.Ghost}
          size={ControlSize.Small}
          aria-label={t`Change ${label}`}
          onClick={onChange}
        >
          {t`Change`}
        </Button>
      </SummaryHeader>
      {selected && <Text>{selected}</Text>}
      {shownLines.length > 0 && (
        <SummaryLines layout={DescriptionListLayout.Inline}>
          {shownLines.map(({ id, label: term, text }) => (
            <DescriptionItem key={id}>
              <DescriptionTerm>{term}</DescriptionTerm>
              <DescriptionDetails>
                {step.kind === 'text' ? <Text clamp={shownTextLines}>{text}</Text> : text}
              </DescriptionDetails>
            </DescriptionItem>
          ))}
        </SummaryLines>
      )}
      {isIncomplete && <Text color={TextColor.Muted}>{t`Not everything here can be shown right now.`}</Text>}
      {isEmpty && !isIncomplete && <Text color={TextColor.Muted}>{emptyText()}</Text>}
    </SummarySection>
  );
}
