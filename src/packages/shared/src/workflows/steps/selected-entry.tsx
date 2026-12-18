import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Alert, Expandable, Heading, HeadingSize, Tone } from '@dm-tool/design-system';
import type { PluginPack } from '@dm-tool/system-api';

import { MarkdownText } from '../../markdown/markdown-text';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { SelectedEntryRoot } from './selected-entry.styled';

export function SelectedEntry({ entryId, pack }: { entryId: string; pack: PluginPack }) {
  const { t } = useLingui();
  const localize = useLocalize();
  const headingId = useId();
  const entry = useFindEntry(pack)(entryId);
  const isOpen = useRuleEntries()?.find(entryId)?.isOpen ?? true;
  const name = entry ? localize(entry.name) : entryId;
  const description = entry?.description && localize(entry.description);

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
      {isOpen && description && (
        <Expandable key={entryId} moreLabel={t`Show more`} lessLabel={t`Show less`}>
          <MarkdownText>{description}</MarkdownText>
        </Expandable>
      )}
    </SelectedEntryRoot>
  );
}
