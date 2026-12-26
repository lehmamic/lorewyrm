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

import { EntryCard } from '../../compendium/entry-card.styled';
import { EntryFacts } from '../../compendium/entry-facts';
import { EntryName } from '../../links/entry-name';
import { LinkKind } from '../../links/link-kind';
import { LinkScope } from '../../links/link-scope';
import { OpenEntryWithoutText } from '../../links/open-entry-without-text';
import { PluginText } from '../../links/plugin-text';
import { NotAvailable } from '../../links/summary-text';
import { MarkdownText } from '../../markdown/markdown-text';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { useRuleEntryImage } from '../../rule-engine/rule-entries/use-rule-entry-image';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { EntryDetailsButton } from '../entry-details-button';
import { SelectedEntryImage, SelectedEntryRoot } from './selected-entry.styled';

type FeatureTextProps = { entryId: string; text: string | undefined; isOpen: boolean };

function FeatureText({ entryId, text, isOpen }: FeatureTextProps) {
  if (!isOpen) {
    return <NotAvailable />;
  }
  return text ? (
    <LinkScope self={{ kind: LinkKind.Compendium, id: entryId }}>
      <MarkdownText>{text}</MarkdownText>
    </LinkScope>
  ) : (
    <EntryCard>
      <OpenEntryWithoutText id={entryId} />
    </EntryCard>
  );
}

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
            <FeatureText entryId={id} text={text} isOpen={isOpen} />
            <EntryDetailsButton entryId={id} name={name} />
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
        <EntryName entryId={entryId}>{name}</EntryName>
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
        <EntryFacts
          facts={described.facts.map(({ label, text }) => ({
            label,
            value: <PluginText self={entryId}>{text}</PluginText>,
          }))}
        />
      )}
      {isOpen && described?.features && (
        <EntryFeatures entryIds={described.features} label={t`What ${name} brings`} pack={pack} />
      )}
      {isOpen && description && (
        <Expandable key={entryId} moreLabel={t`Show more`} lessLabel={t`Show less`}>
          <LinkScope self={{ kind: LinkKind.Compendium, id: entryId }}>
            <MarkdownText>{description}</MarkdownText>
          </LinkScope>
        </Expandable>
      )}
    </SelectedEntryRoot>
  );
}
