import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  Expandable,
  Heading,
  HeadingSize,
  Tone,
} from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { EntryFacts } from '../../compendium/entry-facts';
import { MarkdownText } from '../../markdown/markdown-text';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { useRuleEntryImage } from '../../rule-engine/rule-entries/use-rule-entry-image';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { SelectedEntryImage, SelectedEntryRoot } from './selected-entry.styled';

type EntryFeaturesProps = { entryIds: readonly string[]; label: string; pack: PluginPack };

function EntryFeatures({ entryIds, label, pack }: EntryFeaturesProps) {
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  useLoadRuleEntries(entryIds);
  const features = entryIds.flatMap((id) => {
    const entry = find(id);
    return entry?.description
      ? [{ id, name: localize(entry.name), text: measures.text(localize(entry.description)) }]
      : [];
  });

  if (features.length === 0) {
    return null;
  }
  return (
    <Accordion type="multiple" aria-label={label}>
      {features.map(({ id, name, text }) => (
        <AccordionItem key={id} value={id}>
          <AccordionTrigger>{name}</AccordionTrigger>
          <AccordionContent role="group">
            <MarkdownText>{text}</MarkdownText>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

type SelectedEntryProps = { entryId: string; pack: PluginPack; pluginId: string };

export function SelectedEntry({ entryId, pack, pluginId }: SelectedEntryProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const headingId = useId();
  const entry = useFindEntry(pack)(entryId);
  const found = useRuleEntries()?.find(entryId);
  const isOpen = found?.isOpen ?? true;
  const image = useRuleEntryImage()(isOpen ? found?.image : undefined);
  const described = useOptionDescriptions(pluginId, isOpen ? [entryId] : [])(entryId);
  const name = entry ? localize(entry.name) : entryId;
  const description = entry?.description && measures.text(localize(entry.description));

  return (
    <SelectedEntryRoot aria-labelledby={headingId}>
      <Heading level={3} size={HeadingSize.Small} id={headingId}>
        {name}
      </Heading>
      {!isOpen && (
        <Alert
          tone={Tone.Warning}
          title={t`${name} is no longer open here`}
          description={t`Its book is not unlocked for this character. Choose something else to go on.`}
        />
      )}
      {image && <SelectedEntryImage src={image} alt={found?.image?.alt ?? ''} loading="lazy" />}
      {isOpen && described?.facts && (
        <EntryFacts facts={described.facts.map(({ label, text }) => ({ label, value: text }))} />
      )}
      {isOpen && described?.features && (
        <EntryFeatures entryIds={described.features} label={t`What ${name} brings`} pack={pack} />
      )}
      {isOpen && description && (
        <Expandable key={entryId} moreLabel={t`Show more`} lessLabel={t`Show less`}>
          <MarkdownText>{description}</MarkdownText>
        </Expandable>
      )}
    </SelectedEntryRoot>
  );
}
