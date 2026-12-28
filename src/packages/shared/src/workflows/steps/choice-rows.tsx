import { useLingui } from '@lingui/react/macro';
import { useId, useState } from 'react';

import { AccordionContent, Badge, Heading, HeadingSize, Tone } from '@lorewyrm/design-system';
import type { OpenChoice } from '@lorewyrm/plugin-api';

import { type ShownOrigin, useEntryOrigin } from '../../character-sheet/features/use-entry-origin';
import { EntryOriginText } from '../../features/entry-origin-text';
import { EntryName } from '../../links/entry-name';
import { partsText } from '../../links/text-part';
import { MarkdownText } from '../../markdown/markdown-text';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { askedChoices } from '../bonus-choices';
import { ChoiceList } from '../choice-list';
import { EntryDetailsButton } from '../entry-details-button';
import { rulePreview, RuleText } from '../rule-text';
import { StepLinks } from '../step-links';
import type { StepRow } from '../step-rows';
import { selectionParts } from '../summary/selection-text';
import { RowBody, RowCard, RowHead, RowList, RowNote, RowTitle, RowTrigger } from './choice-rows.styled';
import { EntryLook } from './selected-entry';
import type { StepProps } from './step-props';

type ChoiceRowProps = {
  row: StepRow;
  openCount: number;
  chosen: string;
  origin: ShownOrigin | null;
  // What a closed row says is still missing.
  missing: string;
  shownBelow?: ReadonlySet<string>;
  context: StepProps;
};

function useChosenText({ pack, state: { character } }: StepProps) {
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  return ({ key, choice }: OpenChoice) =>
    partsText(selectionParts(choice, key, { character, pack, find, localize, measures }));
}

function ChoiceRow({ row, openCount, chosen, origin, missing, shownBelow, context }: ChoiceRowProps) {
  const { pack, pluginId, sheet, state, options, issues, dispatch, openStep } = context;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const noteId = useId();
  const originId = useId();
  const isOpen = useRuleEntries()?.find(row.featureId ?? '')?.isOpen ?? true;
  const entry = row.featureId ? find(row.featureId) : null;
  const [first] = row.choices;
  const choiceName = first?.choice.label ? localize(first.choice.label) : first?.choice.id;
  const name = entry ? localize(entry.name) : (choiceName ?? row.id);
  const text = entry?.description && measures.text(localize(entry.description));
  const summary = entry?.summary && measures.text(localize(entry.summary));
  const short = chosen || (isOpen ? summary : undefined);
  const note = openCount === 0 ? short : missing ? t`Still to choose: ${missing}` : undefined;
  const preview = text && rulePreview(text);
  const isShortened = row.choices.length > 0 && text && preview !== text.trim();
  const isGain = options.gains?.some((id) => (find(id)?.id ?? id) === row.featureId);

  return (
    <RowCard value={row.id}>
      <RowTrigger aria-describedby={[origin && originId, note && noteId].filter(Boolean).join(' ') || undefined}>
        <RowHead>
          <RowTitle>
            {row.featureId ? (
              <EntryName entryId={row.featureId} as="label">
                {name}
              </EntryName>
            ) : (
              name
            )}
            {openCount > 0 && <Badge tone={Tone.Warning}>{t`${openCount} open`}</Badge>}
          </RowTitle>
          {origin && (
            <span id={originId} aria-hidden>
              <EntryOriginText from={origin.from} detail={origin.detail} />
            </span>
          )}
          {note && (
            <RowNote id={noteId} aria-hidden>
              {note}
            </RowNote>
          )}
        </RowHead>
      </RowTrigger>
      {/* Unnamed on purpose, a name would be shared with a landmark or with the fieldset inside. */}
      <AccordionContent role="group" aria-labelledby="">
        <RowBody>
          {row.featureId && !row.isSource && (
            <>
              {isGain && <EntryLook entryId={row.featureId} pluginId={pluginId} />}
              <RuleText
                entryId={row.featureId}
                text={text}
                preview={isShortened ? <MarkdownText>{preview!}</MarkdownText> : undefined}
                isOpen={isOpen}
              />
              <EntryDetailsButton entryId={row.featureId} name={name} />
            </>
          )}
          <ChoiceList
            choices={row.choices}
            offered={context.offered}
            states={options.states}
            issues={issues}
            character={state.character}
            pack={pack}
            pluginId={pluginId}
            sheet={sheet}
            dispatch={dispatch}
            title={name}
            shownBelow={shownBelow}
          />
          <StepLinks choices={row.elsewhere} grants={row.grants} openStep={openStep} />
        </RowBody>
      </AccordionContent>
    </RowCard>
  );
}

type ChoiceRowsProps = StepProps & { rows: readonly StepRow[]; shownBelow?: ReadonlySet<string> };

export function ChoiceRows({ rows, shownBelow, ...context }: ChoiceRowsProps) {
  const { pack, openIssues, options, step, state } = context;
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const localize = useLocalize();
  const originOf = useEntryOrigin({ pack, character: state.character, find, localize });
  const chosenText = useChosenText(context);
  const [shown, setShown] = useState<{ open: string[]; opened: ReadonlySet<string> }>({
    open: [],
    opened: new Set(),
  });
  const isMissing = ({ key }: { key: string }) => openIssues.some(({ choice }) => choice === key);
  // A joined list counts once, a bonus on its tiles on its own.
  const openFieldsOf = ({ choices }: StepRow) =>
    choices.filter((open) => askedChoices([open]).some(isMissing));
  const openCountOf = ({ choices }: StepRow) =>
    choices
      .flatMap(({ bonuses = [], ...open }) => [askedChoices([open]), ...bonuses.map((bonus) => [bonus])])
      .filter((field) => field.some(isMissing)).length;
  const listed = rows.filter(({ featureId, choices }) => choices.length > 0 || (featureId && find(featureId)));
  const isUnanswered = (row: StepRow) =>
    openCountOf(row) > 0 || askedChoices(row.choices).some((open) => chosenText(open) === '');
  // In a step of choices one row after the other opens, elsewhere every row with something open.
  const isChoicesStep = step.kind === 'choices';
  const next = listed.find((row) => openCountOf(row) > 0) ?? listed.find(isUnanswered);
  const due = isChoicesStep ? (next ? [next] : []) : listed.filter(isUnanswered);
  // A row opens by itself once, after that only the player opens and closes it.
  const fresh = due.filter((row) => !shown.opened.has(row.id)).map(({ id }) => id);
  if (fresh.length > 0) {
    setShown({ open: [...shown.open, ...fresh], opened: new Set([...shown.opened, ...fresh]) });
  }

  const missingOf = (row: StepRow) =>
    !isChoicesStep || shown.open.includes(row.id)
      ? ''
      : openFieldsOf(row)
          .map(({ choice }) => (choice.label ? localize(choice.label) : choice.id))
          .join(', ');

  if (listed.length === 0) {
    return null;
  }
  return (
    <>
      {listed.some(({ featureId }) => options.gains?.some((id) => (find(id)?.id ?? id) === featureId)) ? (
        <Heading level={3} size={HeadingSize.Small}>
          {t`What you gain`}
        </Heading>
      ) : null}
      <RowList
        type="multiple"
        role="group"
        aria-label={t`Features and choices`}
        value={shown.open}
        onValueChange={(open: string[]) => setShown((current) => ({ ...current, open }))}
      >
        {listed.map((row) => (
          <ChoiceRow
            key={row.id}
            row={row}
            openCount={openCountOf(row)}
            chosen={askedChoices(row.choices).map(chosenText).filter(Boolean).join(', ')}
            origin={step.kind === 'choices' && row.featureId ? originOf(row.featureId) : null}
            missing={missingOf(row)}
            shownBelow={shownBelow}
            context={context}
          />
        ))}
      </RowList>
    </>
  );
}
