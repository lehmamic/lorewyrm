import { useLingui } from '@lingui/react/macro';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useId } from 'react';

import { ButtonVariant, ControlSize } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { MarkdownText } from '../markdown/markdown-text';
import { useMeasures } from '../measures/use-measures';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { EntryDetailsButton } from './entry-details-button';
import { EntryText } from './entry-text';
import { MoreButton, MorePanel } from './option-more.styled';
import type { OptionData, OptionMore as More } from './step-option';

function EntryMore({ entryId, pack }: { entryId: string; pack: PluginPack }) {
  const localize = useLocalize();
  const measures = useMeasures();
  useLoadRuleEntries([entryId]);
  const entry = useFindEntry(pack)(entryId);
  const isOpen = useRuleEntries()?.find(entryId)?.isOpen ?? true;
  const text = entry?.description && measures.text(localize(entry.description));
  const summary = entry?.summary && measures.text(localize(entry.summary));

  return <EntryText entryId={entryId} text={text} summary={summary} isOpen={isOpen} />;
}

type OptionMoreProps = {
  option: OptionData & { more: More };
  pack: PluginPack;
  isOpen: boolean;
  onToggle: () => void;
};

export function OptionMore({ option: { label, more, entryId }, pack, isOpen, onToggle }: OptionMoreProps) {
  const { t } = useLingui();
  const panelId = useId();

  return (
    <>
      <MoreButton
        type="button"
        variant={ButtonVariant.Ghost}
        size={ControlSize.Small}
        iconStart={isOpen ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-label={isOpen ? t`Less: ${label}` : t`More about it: ${label}`}
        onClick={onToggle}
      >
        {isOpen ? t`Less` : t`More about it`}
      </MoreButton>
      <MorePanel id={panelId} hidden={!isOpen}>
        {isOpen && (
          <>
            {'text' in more ? (
              <MarkdownText>{more.text}</MarkdownText>
            ) : (
              <EntryMore entryId={more.entryId} pack={pack} />
            )}
            {entryId && <EntryDetailsButton entryId={entryId} name={label} />}
          </>
        )}
      </MorePanel>
    </>
  );
}
