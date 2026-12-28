import { useLingui } from '@lingui/react/macro';
import { useId, useState } from 'react';

import { AccordionContent, Badge, Heading, HeadingSize, Tone } from '@lorewyrm/design-system';
import type { OpenChoice } from '@lorewyrm/plugin-api';

import { EntryName } from '../../links/entry-name';
import { partsText } from '../../links/text-part';
import { MarkdownText } from '../../markdown/markdown-text';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { askedChoices } from '../bonus-choices';
import { ChoiceField } from '../choices/choice-field';
import { tileBonuses } from '../choices/tile-bonus';
import { EntryDetailsButton } from '../entry-details-button';
import { choiceError } from '../issues';
import { rulePreview, RuleText } from '../rule-text';
import { StepLinks } from '../step-links';
import type { StepRow } from '../step-rows';
import { selectionParts } from '../summary/selection-text';
import { RowBody, RowCard, RowHead, RowList, RowNote, RowTitle, RowTrigger } from './choice-rows.styled';
import { EntryLook } from './selected-entry';
import type { StepProps } from './step-props';

type ChoiceRowProps = { row: StepRow; openCount: number; chosen: string; context: StepProps };

function useChosenText({ pack, state: { character } }: StepProps) {
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  return ({ key, choice }: OpenChoice) =>
    partsText(selectionParts(choice, key, { character, pack, find, localize, measures }));
}

function ChoiceRow({ row, openCount, chosen, context }: ChoiceRowProps) {
  const { pack, pluginId, sheet, state, options, issues, dispatch, openStep } = context;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const noteId = useId();
  const isOpen = useRuleEntries()?.find(row.featureId ?? '')?.isOpen ?? true;
  const entry = row.featureId ? find(row.featureId) : null;
  const [first] = row.choices;
  const choiceName = first?.choice.label ? localize(first.choice.label) : first?.choice.id;
  const name = entry ? localize(entry.name) : (choiceName ?? row.id);
  const text = entry?.description && measures.text(localize(entry.description));
  const summary = entry?.summary && measures.text(localize(entry.summary));
  const short = chosen || (isOpen ? summary : undefined);
  const note = openCount > 0 ? undefined : short;
  const preview = text && rulePreview(text);
  const isShortened = row.choices.length > 0 && text && preview !== text.trim();
  const isGain = options.gains?.some((id) => (find(id)?.id ?? id) === row.featureId);

  return (
    <RowCard value={row.id}>
      <RowTrigger aria-describedby={note ? noteId : undefined}>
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
          {row.featureId && (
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
          {row.choices.map((open) => (
            <ChoiceField
              key={open.key}
              open={open}
              state={options.states?.[open.key]}
              error={choiceError(issues, open.key)}
              bonuses={tileBonuses(open, options.states, issues)}
              character={state.character}
              pack={pack}
              pluginId={pluginId}
              sheet={sheet}
              dispatch={dispatch}
              title={name}
            />
          ))}
          <StepLinks choices={row.elsewhere} openStep={openStep} />
        </RowBody>
      </AccordionContent>
    </RowCard>
  );
}

type ChoiceRowsProps = StepProps & { rows: readonly StepRow[] };

export function ChoiceRows({ rows, ...context }: ChoiceRowsProps) {
  const { pack, openIssues, options } = context;
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const chosenText = useChosenText(context);
  const [shown, setShown] = useState<{ open: string[]; opened: ReadonlySet<string> }>({
    open: [],
    opened: new Set(),
  });
  const openCountOf = ({ choices }: StepRow) =>
    askedChoices(choices).filter(({ key }) => openIssues.some(({ choice }) => choice === key)).length;
  const listed = rows.filter(({ featureId, choices }) => choices.length > 0 || (featureId && find(featureId)));
  const isUnanswered = (row: StepRow) =>
    openCountOf(row) > 0 || askedChoices(row.choices).some((open) => chosenText(open) === '');
  // A row opens by itself once, after that only the player opens and closes it.
  const fresh = listed.filter((row) => isUnanswered(row) && !shown.opened.has(row.id)).map(({ id }) => id);
  if (fresh.length > 0) {
    setShown({ open: [...shown.open, ...fresh], opened: new Set([...shown.opened, ...fresh]) });
  }

  if (listed.length === 0) {
    return null;
  }
  return (
    <>
      {options.gains?.length ? (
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
            context={context}
          />
        ))}
      </RowList>
    </>
  );
}
