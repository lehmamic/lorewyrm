import { useLingui } from '@lingui/react/macro';
import { Plus, Trash2 } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  Alert,
  Button,
  IconButton,
  SettingRow,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  Text,
  TextColor,
  TextSize,
  toast,
  Tone,
} from '@lorewyrm/design-system';
import type { CharacterPlay, DerivedStats, PluginPack } from '@lorewyrm/plugin-api';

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
import { AddEntryDialog, type SubmitAddition } from './add-entry-dialog';
import { useAdditionOrigin } from './additions-context';
import { CharacterAdditionAccess } from './character-addition-access';
import { AdditionHint } from './character-additions.styled';
import { characterDraftOf } from './character-draft-of';
import { useAddCharacterAdditionMutation } from './use-add-character-addition-mutation';
import { useOfferedKinds } from './use-addition-terms';
import { useRemoveCharacterAdditionMutation } from './use-remove-character-addition-mutation';
import { useRestoreCharacterAdditionMutation } from './use-restore-character-addition-mutation';

type CharacterAdditionsProps = { character: characterAdditions_character$key; pack: PluginPack; pluginId: string };

export function CharacterAdditions({ character: characterRef, pack, pluginId }: CharacterAdditionsProps) {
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
  const { id, state, play, migrationHold, viewerAdditionAccess, additions, calculation } = useFragment(
    graphql`
      fragment characterAdditions_character on Character {
        id
        state
        play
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
  const stats = useMemo(
    (): DerivedStats => (calculation?.stats ? (JSON.parse(calculation.stats) as DerivedStats) : { values: {} }),
    [calculation?.stats],
  );
  const draft = useMemo(
    () => (state ? characterDraftOf(state, knownPlay(play, stats), additions) : null),
    [additions, play, state, stats],
  );
  const hadIds = useMemo(() => {
    if (!state) {
      return [];
    }
    const traced = traceEntries(characterDraftOf(state, undefined, additions), find);
    return [...traced, ...(stats.entries ?? [])].map((entry) => entry.id);
  }, [additions, find, state, stats]);
  const carriedIds = useMemo(
    () =>
      Object.values(draft?.play?.inventory ?? {}).flatMap((item) =>
        'entry' in item ? [item.entry, ...(item.holds ? [item.holds] : [])] : [],
      ),
    [draft],
  );
  useLoadRuleEntries(hadIds);
  useLoadRuleEntries(carriedIds);
  const has = useMemo(() => new Set(hadIds.map((entryId) => find(entryId)?.id ?? entryId)), [find, hadIds]);

  const hasAll = viewerAdditionAccess === CharacterAdditionAccess.All;
  const hasOwn = viewerAdditionAccess === CharacterAdditionAccess.OwnEntries;
  const allowed = useMemo(
    () => (pack.additionKinds ?? []).filter((kind) => hasAll || (hasOwn && kind.ownerMayAdd)),
    [hasAll, hasOwn, pack.additionKinds],
  );
  const offered = useOfferedKinds(pluginId, draft, allowed);
  const { kinds } = offered;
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

  if (!canAdd && additions.length === 0 && offered.failed.length === 0) {
    return null;
  }

  const nameOf = (entryId: string) => {
    const entry = find(entryId);
    return entry ? measures.text(localize(entry.name)) : entryId;
  };

  const unanswered = offered.failed.map((kind) => measures.text(localize(kind.label))).join(', ');

  const submit: SubmitAddition = (addition, lostOnFailure) => {
    setRefusal(null);
    add
      .execute({ input: { id, ...addition, ...(addition.way && { locale }) }, locale })
      .then(({ addCharacterAddition }) => {
        setIsAdding(false);
        if (addCharacterAddition.isAdded === false) {
          const name = nameOf(addition.entryId);
          const lost = lostOnFailure?.join(', ');
          toast({
            title: t`The roll failed`,
            description: lost ? t`${name} was not added. Lost: ${lost}.` : t`${name} was not added. Nothing was lost.`,
            tone: Tone.Warning,
          });
        }
      })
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
        {offered.failed.length > 0 && (
          <SettingsSectionBody>
            <Alert
              tone={Tone.Warning}
              title={t`Some entries cannot be offered right now`}
              description={t`The rules could not say whether this character can get: ${unanswered}.`}
              action={<Button onClick={offered.retry}>{t`Try again`}</Button>}
            />
          </SettingsSectionBody>
        )}
        {canAdd && (
          <SettingsSectionFooter>
            <Button ref={addButtonRef} iconStart={<Plus aria-hidden />} onClick={openDialog}>
              {t`Add entry`}
            </Button>
          </SettingsSectionFooter>
        )}
      </SettingsSection>
      {isAdding && canAdd && draft && (
        <AddEntryDialog
          pack={pack}
          pluginId={pluginId}
          character={draft}
          stats={stats}
          nameOf={nameOf}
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

// Why: the plugin answers on what the character carries, the calculated inventory while the player has none.
function knownPlay(play: string | null | undefined, stats: DerivedStats): CharacterPlay | undefined {
  const parsed = play ? (JSON.parse(play) as CharacterPlay) : undefined;
  const inventory = parsed?.inventory ?? stats.inventory;
  return parsed || inventory ? { ...parsed, ...(inventory && { inventory }) } : undefined;
}
