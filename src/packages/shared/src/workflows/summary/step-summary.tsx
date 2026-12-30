import { Trans, useLingui } from '@lingui/react/macro';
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

import { EntryName } from '../../links/entry-name';
import { entryPart, joinParts } from '../../links/text-part';
import { TextParts } from '../../links/text-parts';
import type { StepOptionsState } from '../use-step-options';
import { SummaryHeader, SummaryLines, SummarySection } from './step-summary.styled';
import {
  alreadyOwned,
  boughtNames,
  choiceLines,
  fieldLines,
  ownedNames,
  shownChoices,
  type SummaryContext,
  type SummaryLine,
  type Swap,
  valueLines,
} from './summary-lines';

const shownTextLines = 3;
const kindsAskingThePlugin: readonly WorkflowStep['kind'][] = ['select-entry', 'choices', 'equipment', 'text'];

type StepSummaryProps = {
  step: WorkflowStep;
  options: StepOptionsState;
  context: SummaryContext;
  // Already listed with their origin above the steps.
  receivedIds: ReadonlySet<string>;
  onChange: () => void;
};

function Swapped({ swap }: { swap: Swap }) {
  const gone = <TextParts parts={swap.gone} />;
  const added = <TextParts parts={swap.added} />;
  return (
    <Text color={TextColor.Secondary}>
      <Trans>
        {gone} swapped for {added}
      </Trans>
    </Text>
  );
}

export function StepSummary({ step, options, context, receivedIds, onChange }: StepSummaryProps) {
  const { t } = useLingui();
  const headingId = useId();
  const { find, localize } = context;
  const label = localize(step.label);
  const gains = options.options.gains ?? [];
  const items = step.kind === 'equipment' ? ownedNames(step, context) : [];
  const bought = step.kind === 'equipment' ? boughtNames(context, options.options.shop) : [];
  const selected = step.kind === 'select-entry' ? ownedNames(step, context) : [];
  const lines: SummaryLine[] = [
    ...choiceLines(step, options, context),
    ...(step.kind === 'values' ? valueLines(step, context) : []),
    ...(step.kind === 'text' ? fieldLines(step, context) : []),
    ...(items.length > 0 ? [{ id: 'items', label: t`More equipment`, text: items }] : []),
    ...(bought.length > 0 ? [{ id: 'bought', label: t`Bought`, text: bought }] : []),
    ...(gains.length > 0
      ? [
          {
            id: 'gains',
            label: t`What you gain`,
            text: joinParts(gains.map((id) => [entryPart(id, find, localize)])),
          },
        ]
      : []),
  ];

  const isIncomplete = options.hasFailed && kindsAskingThePlugin.includes(step.kind);
  const isEmpty = selected.length === 0 && lines.length === 0;
  const owned = alreadyOwned(step, options, context, receivedIds);
  const shownLines: SummaryLine[] =
    owned.length > 0 ? [...lines, { id: 'owned', label: t`Already yours`, text: owned }] : lines;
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
      {selected.length > 0 && (
        <Text>
          <TextParts parts={selected} />
        </Text>
      )}
      {shownLines.length > 0 && (
        <SummaryLines layout={DescriptionListLayout.Inline}>
          {shownLines.map(({ id, label: term, origin, text, swapped }) => {
            const shown = typeof text === 'string' ? text : <TextParts parts={text} />;
            return (
              <DescriptionItem key={id}>
                <DescriptionTerm>
                  {term}
                  {origin && (
                    <>
                      {' ('}
                      <EntryName entryId={origin.entryId}>{origin.name}</EntryName>
                      {')'}
                    </>
                  )}
                </DescriptionTerm>
                <DescriptionDetails>
                  {step.kind === 'text' ? <Text clamp={shownTextLines}>{shown}</Text> : shown}
                  {swapped && <Swapped swap={swapped} />}
                </DescriptionDetails>
              </DescriptionItem>
            );
          })}
        </SummaryLines>
      )}
      {isIncomplete && <Text color={TextColor.Muted}>{t`Not everything here can be shown right now.`}</Text>}
      {isEmpty && !isIncomplete && <Text color={TextColor.Muted}>{emptyText()}</Text>}
    </SummarySection>
  );
}
