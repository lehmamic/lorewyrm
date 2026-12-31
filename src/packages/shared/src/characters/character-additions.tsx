import { useLingui } from '@lingui/react/macro';
import { Plus, Trash2 } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  Button,
  IconButton,
  SettingRow,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';
import type { DerivedStats, PluginPack } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { useErrorMessage } from '../feedback/use-error-message';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { useMeasures } from '../measures/use-measures';
import { traceEntries } from '../rule-engine/character-entries';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import type { characterAdditions_character$key } from './__generated__/characterAdditions_character.graphql';
import { AddEntryDialog, type NewAddition } from './add-entry-dialog';
import { useAdditionOrigin } from './additions-context';
import { CharacterAdditionAccess } from './character-addition-access';
import { AdditionHint } from './character-additions.styled';
import { characterDraftOf } from './character-draft-of';
import { useAddCharacterAdditionMutation } from './use-add-character-addition-mutation';
import { useRemoveCharacterAdditionMutation } from './use-remove-character-addition-mutation';
import { useRestoreCharacterAdditionMutation } from './use-restore-character-addition-mutation';

type CharacterAdditionsProps = { character: characterAdditions_character$key; pack: PluginPack };

export function CharacterAdditions({ character: characterRef, pack }: CharacterAdditionsProps) {
  const { t } = useLingui();
  const messageOf = useErrorMessage();
  const { locale } = useLocale();
  const localize = useLocalize();
  const measures = useMeasures();
  const originOf = useAdditionOrigin();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const add = useAddCharacterAdditionMutation();
  const remove = useRemoveCharacterAdditionMutation();
  const restore = useRestoreCharacterAdditionMutation();
  const { id, state, migrationHold, viewerAdditionAccess, additions, calculation } = useFragment(
    graphql`
      fragment characterAdditions_character on Character {
        id
        state
        migrationHold {
          reason
        }
        viewerAdditionAccess
        additions {
          entryId
          role
          note
          isFromGameMaster
        }
        calculation {
          stats
        }
      }
    `,
    characterRef,
  );
  const [isAdding, setIsAdding] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const find = useFindEntry(pack);
  const stats = calculation?.stats;
  const hadIds = useMemo(() => {
    if (!state) {
      return [];
    }
    const traced = traceEntries(characterDraftOf(state, undefined, additions), find);
    const derived = stats ? ((JSON.parse(stats) as DerivedStats).entries ?? []) : [];
    return [...traced, ...derived].map((entry) => entry.id);
  }, [additions, find, state, stats]);
  useLoadRuleEntries(hadIds);
  const has = useMemo(() => new Set(hadIds.map((entryId) => find(entryId)?.id ?? entryId)), [find, hadIds]);

  const hasAll = viewerAdditionAccess === CharacterAdditionAccess.All;
  const hasOwn = viewerAdditionAccess === CharacterAdditionAccess.OwnEntries;
  const kinds = (pack.additionKinds ?? []).filter((kind) => hasAll || (hasOwn && kind.ownerMayAdd));
  const isEditable = state !== null && !migrationHold;
  const canAdd = isEditable && kinds.length > 0;
  const canRemove = (isFromGameMaster: boolean) => isEditable && (hasAll || (hasOwn && !isFromGameMaster));

  const openDialog = useCallback(() => {
    setRefusal(null);
    setIsAdding(true);
  }, []);

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'character.additions.add',
        title: t`Add entry`,
        section: AppCommandSection.Character,
        effect: AppCommandEffect.Change,
        icon: <Plus aria-hidden />,
        parameters: noParameters,
        isAvailable: canAdd,
        run: openDialog,
      },
    ],
    [canAdd, openDialog, t],
  );
  useRegisterAppCommands(commands);

  if (!canAdd && additions.length === 0) {
    return null;
  }

  const nameOf = (entryId: string) => {
    const entry = find(entryId);
    return entry ? measures.text(localize(entry.name)) : entryId;
  };

  const submit = (addition: NewAddition) => {
    setRefusal(null);
    add
      .execute({ input: { id, ...addition }, locale })
      .then(() => setIsAdding(false))
      .catch((error: unknown) => setRefusal(messageOf(error)));
  };

  const take = async (entryId: string) => {
    const name = nameOf(entryId);
    const variables = { input: { id, entryId }, locale };
    try {
      await remove.execute(variables);
      addButtonRef.current?.focus();
      showUndo({ title: t`Removed ${name}`, onUndo: () => void restore.execute(variables).catch(showError) });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      <SettingsSection title={t`Added entries`} description={t`Received outside the choices of this character.`}>
        {additions.length === 0 && (
          <SettingsSectionBody>
            <Text size={TextSize.Small} color={TextColor.Muted}>
              {t`Nothing added yet.`}
            </Text>
          </SettingsSectionBody>
        )}
        {additions.map((addition) => {
          const name = nameOf(addition.entryId);
          return (
            <SettingRow
              key={addition.entryId}
              label={name}
              hint={<AdditionHint>{[originOf(addition), addition.note].filter(Boolean).join(' · ')}</AdditionHint>}
            >
              {canRemove(addition.isFromGameMaster) && (
                <IconButton
                  label={t`Remove ${name}`}
                  icon={<Trash2 aria-hidden />}
                  disabled={remove.isProcessing}
                  onClick={() => void take(addition.entryId)}
                />
              )}
            </SettingRow>
          );
        })}
        {canAdd && (
          <SettingsSectionFooter>
            <Button ref={addButtonRef} iconStart={<Plus aria-hidden />} onClick={openDialog}>
              {t`Add entry`}
            </Button>
          </SettingsSectionFooter>
        )}
      </SettingsSection>
      {isAdding && canAdd && (
        <AddEntryDialog
          pack={pack}
          kinds={kinds}
          has={has}
          isProcessing={add.isProcessing}
          refusal={refusal}
          onSubmit={submit}
          onClose={() => setIsAdding(false)}
          onReturnFocus={() => addButtonRef.current?.focus()}
        />
      )}
    </>
  );
}
