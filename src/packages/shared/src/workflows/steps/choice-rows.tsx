import { useLingui } from '@lingui/react/macro';
import { useId, useState } from 'react';

import { AccordionContent, Badge, Heading, HeadingSize, Tone } from '@lorewyrm/design-system';
import { chosenOptions, type OpenChoice } from '@lorewyrm/plugin-api';

import { EntryName } from '../../links/entry-name';
import { MarkdownText } from '../../markdown/markdown-text';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { ChoiceField } from '../choices/choice-field';
import { EntryDetailsButton } from '../entry-details-button';
import { choiceError } from '../issues';
import { firstParagraph, RuleText } from '../rule-text';
import { StepLinks } from '../step-links';
import type { StepRow } from '../step-rows';
import { RowBody, RowCard, RowHead, RowList, RowNote, RowTitle, RowTrigger } from './choice-rows.styled';
import type { StepProps } from './step-props';

type ChoiceRowProps = { row: StepRow; openCount: number; context: StepProps };

function useChosenNames({ pack, state }: StepProps) {
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  return (choices: readonly OpenChoice[]) =>
    choices.flatMap(({ key, choice }) => {
      const selection = state.character.choices[key];
      return [
        ...chosenOptions(choice, selection).map(({ id, label }) => (label ? measures.text(localize(label)) : id)),
        ...(selection?.entries ?? []).map((id) => {
          const entry = find(id);
          return entry ? localize(entry.name) : id;
        }),
      ];
    });
}

function ChoiceRow({ row, openCount, context }: ChoiceRowProps) {
  const { pack, pluginId, sheet, state, options, issues, dispatch, openStep } = context;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const noteId = useId();
  const chosen = useChosenNames(context)(row.choices);
  const isOpen = useRuleEntries()?.find(row.featureId ?? '')?.isOpen ?? true;
  const entry = row.featureId ? find(row.featureId) : null;
  const [first] = row.choices;
  const choiceName = first?.choice.label ? localize(first.choice.label) : first?.choice.id;
  const name = entry ? localize(entry.name) : (choiceName ?? row.id);
  const text = entry?.description && measures.text(localize(entry.description));
  const summary = entry?.summary && measures.text(localize(entry.summary));
  const short = chosen.length > 0 ? chosen.join(', ') : isOpen ? summary : undefined;
  const note = openCount > 0 ? undefined : short;
  const paragraph = text && firstParagraph(text);
  const isShortened = row.choices.length > 0 && text && paragraph !== text.trim();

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
              <RuleText
                entryId={row.featureId}
                text={text}
                preview={isShortened ? <MarkdownText>{paragraph!}</MarkdownText> : undefined}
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
  const [shown, setShown] = useState<{ open: string[]; opened: ReadonlySet<string> }>({
    open: [],
    opened: new Set(),
  });
  const openCountOf = ({ choices }: StepRow) =>
    choices.filter(({ key }) => openIssues.some(({ choice }) => choice === key)).length;
  const listed = rows.filter(({ featureId, choices }) => choices.length > 0 || (featureId && find(featureId)));
  // A row opens by itself once, after that only the player opens and closes it.
  const fresh = listed.filter((row) => openCountOf(row) > 0 && !shown.opened.has(row.id)).map(({ id }) => id);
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
          <ChoiceRow key={row.id} row={row} openCount={openCountOf(row)} context={context} />
        ))}
      </RowList>
    </>
  );
}
