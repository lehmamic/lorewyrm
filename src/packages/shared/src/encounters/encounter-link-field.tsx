import { Link } from 'react-router';

import { Combobox, Field } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { EncounterLinkField as FieldRoot } from './encounter-builder.styled';
import type { EncounterLinkKind } from './encounter-link';
import { useEncounterLink } from './use-encounter-link';

const noTarget = 'none';

export type EncounterLinkFieldProps = {
  encounterId: string;
  kind: EncounterLinkKind;
  label: string;
  noneLabel: string;
  searchLabel: string;
  emptyText: string;
  targets: readonly { readonly id: string; readonly name: string }[];
  value: { id: string; path: string; openLabel: string } | null;
};

export function EncounterLinkField({
  encounterId,
  kind,
  label,
  noneLabel,
  searchLabel,
  emptyText,
  targets,
  value,
}: EncounterLinkFieldProps) {
  const showError = useErrorToast();
  const { link, isProcessing } = useEncounterLink(kind);

  return (
    <FieldRoot>
      <Field label={label}>
        <Combobox
          options={[
            { value: noTarget, label: noneLabel },
            ...targets.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          value={value?.id ?? noTarget}
          disabled={isProcessing}
          onValueChange={(next) => void link(encounterId, next === noTarget ? null : next).catch(showError)}
          placeholder={noneLabel}
          searchPlaceholder={searchLabel}
          emptyText={emptyText}
        />
      </Field>
      {value && <Link to={value.path}>{value.openLabel}</Link>}
    </FieldRoot>
  );
}
