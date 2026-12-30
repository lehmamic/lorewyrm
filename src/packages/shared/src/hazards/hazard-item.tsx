import { useLingui } from '@lingui/react/macro';
import { X } from 'lucide-react';

import { ControlSize, Field, IconButton, NumberInput, Switch, Textarea } from '@lorewyrm/design-system';

import { useSavedDraft } from '../app-steering/use-saved-draft';
import { CompendiumEntryHover } from '../compendium/compendium-entry-hover';
import { CombatantQuantity } from '../encounters/combatant-controls';
import { CombatantKind, CombatantName } from '../encounters/combatant-item.styled';
import { useLocale } from '../i18n/locale-provider';
import { HazardCard, HazardControls, HazardHeader, HazardInitiative, HazardTitle } from './hazard.styled';
import { HazardDetails, HazardKind } from './hazard-details';
import { type HazardRow, maxNoteLength, type PartyMember } from './hazard-row';
import type { LoadedHazardRules } from './hazard-rules';

export const maximumInitiative = 1_000;
export const suggestedInitiative = 10;

function HazardNote({
  name,
  note,
  onChange,
}: {
  name: string;
  note: string | null;
  onChange: (note: string | null) => void;
}) {
  const { t } = useLingui();
  const saved = note ?? '';
  const [draft, setDraft] = useSavedDraft(saved);

  return (
    <Field label={t`Note`}>
      <Textarea
        aria-label={t`Note on ${name}`}
        autoResize
        minRows={1}
        maxLength={maxNoteLength}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          const next = draft.trim() === '' ? '' : draft;
          setDraft(next);
          if (next !== saved) {
            onChange(next || null);
          }
        }}
      />
    </Field>
  );
}

type HazardItemProps = {
  campaignId: string;
  row: HazardRow;
  rules: LoadedHazardRules | null;
  party: readonly PartyMember[];
  onChange: (patch: Partial<HazardRow>) => void;
  onRemove: () => void;
};

export function HazardItem({ campaignId, row, rules, party, onChange, onRemove }: HazardItemProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { name, entryId, quantity, note, initiative, level } = row;

  return (
    <HazardCard asChild>
      <li aria-label={name}>
        <HazardHeader>
          <HazardTitle>
            <CombatantName>
              <CompendiumEntryHover entryId={entryId}>{name}</CompendiumEntryHover>
            </CombatantName>
            <CombatantKind>
              <HazardKind entryId={entryId} campaignId={campaignId} />
            </CombatantKind>
          </HazardTitle>
          <IconButton label={t`Remove ${name}`} icon={<X aria-hidden />} size={ControlSize.Small} onClick={onRemove} />
        </HazardHeader>
        <HazardControls>
          <CombatantQuantity name={name} quantity={quantity} onChange={(next) => onChange({ quantity: next })} />
          <Switch
            size={ControlSize.Small}
            label={t`In the initiative`}
            aria-label={t`In the initiative: ${name}`}
            checked={initiative !== null}
            onCheckedChange={(checked) => onChange({ initiative: checked ? suggestedInitiative : null })}
          />
          {initiative !== null && (
            <HazardInitiative>
              <NumberInput
                aria-label={t`Initiative of ${name}`}
                size={ControlSize.Small}
                locale={locale}
                decrementLabel={t`Less`}
                incrementLabel={t`More`}
                min={-maximumInitiative}
                max={maximumInitiative}
                value={initiative}
                onValueChange={(next) =>
                  next !== null && next !== initiative && onChange({ initiative: Math.round(next) })
                }
              />
            </HazardInitiative>
          )}
        </HazardControls>
        <HazardNote name={name} note={note} onChange={(next) => onChange({ note: next })} />
        <HazardDetails
          name={name}
          entryId={entryId}
          campaignId={campaignId}
          rules={rules}
          party={party}
          level={level}
          onLevelChange={(next) => onChange({ level: next })}
        />
      </li>
    </HazardCard>
  );
}
