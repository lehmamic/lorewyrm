import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useRef, useState } from 'react';

import { Alert, Button, ButtonVariant, DialogBody, DialogFooter, Field, Tone } from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { BlockedNotice } from '../character-sheet/detail-section';
import { changedDetails, type DetailChange, type Details } from '../details/changed-details';
import { type DetailGroup, editableFacts } from '../details/detail-groups';
import { DetailInput } from '../details/detail-input';
import { useLengthError } from '../details/use-length-error';
import { useErrorMessage } from '../feedback/use-error-message';
import { AliasInput } from '../links/alias-input';
import { useLocalize } from '../rule-engine/use-localize';
import { aliasMaximumLength } from './character-aliases';
import { ChoiceDialog } from './choice-dialog';
import { ChoiceForm } from './choice-dialog.styled';
import { DetailFieldset, DialogActions, WideField } from './details-dialog.styled';

export type UndoneDetails = { details: DetailChange[]; aliases: readonly string[] | null };

type DetailsDialogProps = {
  title: string;
  group: DetailGroup;
  stored: Details;
  aliases: readonly string[];
  canSave: boolean;
  saveDetails: (changes: DetailChange[]) => Promise<DetailChange[]>;
  saveAliases: (aliases: readonly string[]) => Promise<readonly string[]>;
  onClose: (undone: UndoneDetails) => void;
  onReturnFocus: () => void;
};

const isSame = (left: readonly string[], right: readonly string[]) => JSON.stringify(left) === JSON.stringify(right);

export function DetailsDialog(props: DetailsDialogProps) {
  const { title, group, canSave, saveDetails, saveAliases, onClose, onReturnFocus } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  const lengthError = useLengthError();
  const messageOf = useErrorMessage();
  const facts = editableFacts(group);
  const [base, setBase] = useState<Details>(() =>
    Object.fromEntries(
      facts.flatMap((fact) => (fact.kind === 'detail' ? [[fact.field.id, props.stored[fact.field.id] ?? '']] : [])),
    ),
  );
  const [values, setValues] = useState(base);
  const [baseAliases, setBaseAliases] = useState(props.aliases);
  const [aliases, setAliases] = useState(props.aliases);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const undone = useRef<UndoneDetails>({ details: [], aliases: null });
  const changes = changedDetails(base, values);
  const hasNewAliases = !isSame(baseAliases, aliases);
  useAnnounceUnsavedInput(changes.length > 0 || hasNewAliases);
  const isTooLong = facts.some(
    (fact) => fact.kind === 'detail' && lengthError(values[fact.field.id]!, fact.field.maxLength) !== undefined,
  );
  const isBlocked = isTooLong || !canSave;

  const close = () => {
    if (!isSaving) {
      onClose(undone.current);
    }
  };

  const save = async () => {
    setIsSaving(true);
    setRefusal(null);
    try {
      if (changes.length > 0) {
        const reverse = await saveDetails(changes);
        const known = new Set(undone.current.details.map(({ fieldId }) => fieldId));
        undone.current.details.push(...reverse.filter(({ fieldId }) => !known.has(fieldId)));
        setBase(values);
      }
      if (hasNewAliases) {
        const before = await saveAliases(aliases);
        undone.current.aliases ??= before;
        setBaseAliases(aliases);
      }
      onClose(undone.current);
    } catch (error) {
      setRefusal(messageOf(error));
    } finally {
      setIsSaving(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isBlocked && !isSaving) {
      void save();
    }
  };

  return (
    <ChoiceDialog title={title} description={t`All of this is optional.`} onClose={close} onReturnFocus={onReturnFocus}>
      <ChoiceForm onSubmit={submit} noValidate>
        <DialogBody>
          <BlockedNotice />
          {refusal && <Alert tone={Tone.Danger} title={t`This could not be saved`} description={refusal} />}
          <DetailFieldset disabled={isSaving}>
            {facts.map((fact) => {
              if (fact.kind === 'detail') {
                const { id, label, maxLength } = fact.field;
                return (
                  <Field key={id} label={localize(label)} error={lengthError(values[id]!, maxLength)}>
                    <DetailInput
                      field={fact.field}
                      text={values[id]!}
                      onChange={(text) => setValues((current) => ({ ...current, [id]: text }))}
                    />
                  </Field>
                );
              }
              const { id, label } = fact.field;
              return (
                <WideField key={id}>
                  <Field label={label ? localize(label) : t`Further names`}>
                    <AliasInput value={aliases} onChange={setAliases} maxLength={aliasMaximumLength} />
                  </Field>
                </WideField>
              );
            })}
          </DetailFieldset>
        </DialogBody>
        <DialogFooter>
          <DialogActions>
            <Button type="button" variant={ButtonVariant.Ghost} disabled={isSaving} onClick={close}>
              {t`Cancel`}
            </Button>
            <Button type="submit" variant={ButtonVariant.Primary} disabled={isBlocked} isLoading={isSaving}>
              {t`Save`}
            </Button>
          </DialogActions>
        </DialogFooter>
      </ChoiceForm>
    </ChoiceDialog>
  );
}
