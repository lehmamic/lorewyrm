import { useLingui } from '@lingui/react/macro';
import { X } from 'lucide-react';

import { Combobox, ControlSize, IconButton, Text, TextColor, TextElement, TextSize } from '@lorewyrm/design-system';
import type { ItemContent, PluginPack } from '@lorewyrm/plugin-api';

import { useMeasures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';
import { HeldEntryRow } from './inventory-widget.styled';
import { useEntryOptions } from './use-entry-options';

type HeldEntryProps = {
  pack: PluginPack;
  localize: Localize;
  content: ItemContent;
  heldName: string | null;
  held: string | undefined;
  copy: string;
  // Without it the held entry is only shown
  onChange?: (entryId: string | null) => void;
};

export function HeldEntry({ heldName, content, localize, onChange, ...props }: HeldEntryProps) {
  const measures = useMeasures();
  const label = measures.text(localize(content.label));

  if (!onChange) {
    return (
      heldName && (
        <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted}>
          {`${label}: ${heldName}`}
        </Text>
      )
    );
  }
  return <HeldEntryPicker {...props} content={content} localize={localize} label={label} onChange={onChange} />;
}

type HeldEntryPickerProps = Omit<HeldEntryProps, 'heldName' | 'onChange'> & {
  label: string;
  onChange: (entryId: string | null) => void;
};

function HeldEntryPicker({ pack, localize, content, held, copy, label, onChange }: HeldEntryPickerProps) {
  const { t } = useLingui();
  const measures = useMeasures();
  const offered = useEntryOptions(pack, content.holds, localize);
  const options = offered.options.map((option) => ({ ...option, label: measures.text(option.label) }));

  return (
    <HeldEntryRow>
      <Combobox
        aria-label={t`${label} of ${copy}`}
        size={ControlSize.Small}
        options={options}
        keepsOrder={offered.keepsOrder}
        value={held ?? null}
        onValueChange={onChange}
        placeholder={t`Holds nothing`}
        searchPlaceholder={t`Search`}
        emptyText={t`Nothing found`}
      />
      {held && (
        <IconButton
          label={t`Clear ${label} of ${copy}`}
          icon={<X aria-hidden />}
          size={ControlSize.Small}
          onClick={() => onChange(null)}
        />
      )}
    </HeldEntryRow>
  );
}
