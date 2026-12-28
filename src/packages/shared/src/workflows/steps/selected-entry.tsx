import { useLingui } from '@lingui/react/macro';
import { type ReactNode, type Ref, useId } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  Heading,
  HeadingSize,
  Tone,
} from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { EntryFacts } from '../../compendium/entry-facts';
import { EntryName } from '../../links/entry-name';
import { PluginText } from '../../links/plugin-text';
import { MarkdownText } from '../../markdown/markdown-text';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { useRuleEntryImage } from '../../rule-engine/rule-entries/use-rule-entry-image';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { EntryDetailsButton } from '../entry-details-button';
import { EntryText } from '../entry-text';
import { rulePreview, RuleText, startsWithProse } from '../rule-text';
import { SelectedEntryHead, SelectedEntryImage, SelectedEntryRoot } from './selected-entry.styled';

type EntryFeaturesProps = { entryIds: readonly string[]; label: string; pack: PluginPack };

function EntryFeatures({ entryIds, label, pack }: EntryFeaturesProps) {
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const ruleEntries = useRuleEntries();
  useLoadRuleEntries(entryIds);
  const features = entryIds.flatMap((id) => {
    const entry = find(id);
    return entry
      ? [
          {
            id,
            name: localize(entry.name),
            text: entry.description && measures.text(localize(entry.description)),
            isOpen: ruleEntries?.find(id)?.isOpen ?? true,
          },
        ]
      : [];
  });

  if (features.length === 0) {
    return null;
  }
  return (
    <Accordion type="multiple" aria-label={label}>
      {features.map(({ id, name, text, isOpen }) => (
        <AccordionItem key={id} value={id}>
          <AccordionTrigger>
            <EntryName entryId={id} as="label">
              {name}
            </EntryName>
          </AccordionTrigger>
          <AccordionContent role="group">
            <EntryText entryId={id} text={text} isOpen={isOpen} />
            <EntryDetailsButton entryId={id} name={name} />
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

type EntryLookProps = { entryId: string; pluginId: string };

function useEntryLook(entryId: string, pluginId: string) {
  const found = useRuleEntries()?.find(entryId);
  const isOpen = found?.isOpen ?? true;
  const src = useRuleEntryImage()(isOpen ? found?.image : undefined);
  const described = useOptionDescriptions(pluginId, isOpen ? [entryId] : [])(entryId);
  const facts = isOpen ? described?.facts : undefined;

  return {
    isOpen,
    hasFacts: Boolean(facts?.length),
    features: isOpen ? described?.features : undefined,
    look: (
      <>
        {src && <SelectedEntryImage src={src} alt={found?.image?.alt ?? ''} loading="lazy" />}
        {facts && (
          <EntryFacts
            facts={facts.map(({ label, text }) => ({
              label,
              value: <PluginText self={entryId}>{text}</PluginText>,
            }))}
          />
        )}
      </>
    ),
  };
}

// The image of an entry and the facts the plugin names for it.
export function EntryLook({ entryId, pluginId }: EntryLookProps) {
  return useEntryLook(entryId, pluginId).look;
}

type SelectedEntryProps = {
  entryId: string;
  pack: PluginPack;
  pluginId: string;
  headingRef?: Ref<HTMLHeadingElement>;
  action?: ReactNode;
  // Off where the features have rows of their own.
  showsFeatures?: boolean;
  children?: ReactNode;
};

export function SelectedEntry({
  entryId,
  pack,
  pluginId,
  headingRef,
  action,
  showsFeatures = true,
  children,
}: SelectedEntryProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const headingId = useId();
  const entry = useFindEntry(pack)(entryId);
  const { isOpen, hasFacts, features, look } = useEntryLook(entryId, pluginId);
  const name = entry ? localize(entry.name) : entryId;
  const description = entry?.description && measures.text(localize(entry.description));
  const summary = entry?.summary && measures.text(localize(entry.summary));
  const start = description && rulePreview(description);
  const preview = () => {
    if (summary) {
      return <PluginText self={entryId}>{summary}</PluginText>;
    }
    // A table or a heading before the text repeats what the facts already say.
    if (hasFacts && description && !startsWithProse(description)) {
      return null;
    }
    return start && start !== description.trim() ? <MarkdownText>{start}</MarkdownText> : undefined;
  };

  return (
    <SelectedEntryRoot aria-labelledby={headingId}>
      <SelectedEntryHead>
        <Heading level={3} size={HeadingSize.Small} id={headingId} ref={headingRef} tabIndex={-1}>
          <EntryName entryId={entryId}>{name}</EntryName>
        </Heading>
        {action}
      </SelectedEntryHead>
      {!isOpen && (
        <Alert
          tone={Tone.Warning}
          title={t`${name} is no longer open here`}
          description={t`Its book is not unlocked for this character. Choose something else to go on.`}
        />
      )}
      {look}
      {showsFeatures && features && <EntryFeatures entryIds={features} label={t`What ${name} brings`} pack={pack} />}
      {isOpen && !description && summary && <PluginText self={entryId}>{summary}</PluginText>}
      {isOpen && description && (
        <RuleText key={entryId} entryId={entryId} text={description} preview={preview()} isOpen={isOpen} />
      )}
      {children}
    </SelectedEntryRoot>
  );
}
