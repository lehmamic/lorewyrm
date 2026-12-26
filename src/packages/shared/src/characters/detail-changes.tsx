import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import {
  type BlockedReason,
  type DetailDraft,
  type DetailsEditing,
  DetailsEditingProvider,
} from '../character-sheet/details-editing-context';
import { startTabId } from '../character-sheet/sheet-layout';
import { type DetailChange, detailsOf, storedText } from '../details/changed-details';
import { detailGroups, editableFacts } from '../details/detail-groups';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { useRefreshLinks } from '../links/link-index-context';
import type { MutationQueue } from '../relay/use-mutation-queue';
import { useLocalize } from '../rule-engine/use-localize';
import { DetailsDialog, type UndoneDetails } from './details-dialog';
import { useChangeCharacterAliasesMutation } from './use-change-character-aliases-mutation';
import { useChangeCharacterDetailsMutation } from './use-change-character-details-mutation';

type DetailChangesProps = {
  pack: PluginPack;
  characterId: string;
  state: string | null | undefined;
  character: CharacterDraft;
  aliases: readonly string[];
  viewerCanEdit: boolean;
  blockedReason: BlockedReason | null;
  enqueue: MutationQueue['enqueue'];
  onShowSection: (tab: string) => void;
  onOffersAliases: () => () => void;
  children: ReactNode;
};

type AskedGroup = { sectionId: string; origin: Element | null };

function without<T>(map: ReadonlyMap<string, T>, key: string): Map<string, T> {
  const next = new Map(map);
  next.delete(key);
  return next;
}

export function DetailChanges({
  pack,
  characterId,
  state,
  character,
  aliases,
  viewerCanEdit,
  blockedReason,
  enqueue,
  onShowSection,
  onOffersAliases,
  children,
}: DetailChangesProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const { execute: changeDetails } = useChangeCharacterDetailsMutation();
  const { execute: changeAliases } = useChangeCharacterAliasesMutation();
  const refreshLinks = useRefreshLinks();
  const showUndo = useUndoToast();
  const showError = useErrorToast();
  const [drafts, setDrafts] = useState<ReadonlyMap<string, DetailDraft>>(new Map());
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [focusing, setFocusing] = useState<string | null>(null);
  const [asked, setAsked] = useState<AskedGroup | null>(null);
  useAnnounceUnsavedInput([...drafts.values()].some(({ base, text }) => base !== text));
  const latestState = useRef(state);
  const latestAliases = useRef(aliases);
  useEffect(() => {
    latestState.current = state;
    latestAliases.current = aliases;
  }, [aliases, state]);

  const sendDetails = async (wanted: DetailChange[]): Promise<DetailChange[]> => {
    let before = detailsOf(null);
    let changes: DetailChange[] = [];
    await enqueue(async () => {
      const current = latestState.current;
      before = detailsOf(current ? (JSON.parse(current) as CharacterDraft) : null);
      changes = wanted.filter(({ fieldId, text }) => text !== storedText(before[fieldId]));
      if (changes.length === 0) {
        return;
      }
      const { changeCharacterDetails } = await changeDetails({ input: { id: characterId, changes }, locale });
      latestState.current = changeCharacterDetails.character?.state ?? current;
    });
    return changes.map(({ fieldId }) => ({ fieldId, text: before[fieldId] ?? null }));
  };

  const sendAliases = async (next: readonly string[]): Promise<readonly string[]> => {
    let before = latestAliases.current;
    await enqueue(async () => {
      before = latestAliases.current;
      await changeAliases({ input: { id: characterId, aliases: [...next] } });
      latestAliases.current = next;
    });
    refreshLinks();
    return before;
  };

  const offerUndo = (name: string, { details, aliases: former }: UndoneDetails) => {
    if (details.length === 0 && former === null) {
      return;
    }
    const undo = async () => {
      if (details.length > 0) {
        await sendDetails(details);
      }
      if (former !== null) {
        await sendAliases(former);
      }
    };
    showUndo({ title: t`${name} changed`, onUndo: () => void undo().catch(showError) });
  };

  const save = async (fieldId: string, name: string) => {
    const draft = drafts.get(fieldId);
    if (!draft || saving.has(fieldId)) {
      return;
    }
    setSaving((current) => new Set(current).add(fieldId));
    try {
      const details = await sendDetails([{ fieldId, text: storedText(draft.text) }]);
      setDrafts((current) => {
        const latest = current.get(fieldId);
        return !latest || latest.text === draft.text
          ? without(current, fieldId)
          : new Map(current).set(fieldId, { base: draft.text, text: latest.text });
      });
      offerUndo(name, { details, aliases: null });
    } catch (error) {
      showError(error);
    } finally {
      setSaving((current) => new Set([...current].filter((id) => id !== fieldId)));
    }
  };

  const edit = useCallback((fieldId: string, value: string) => {
    setDrafts((current) =>
      current.has(fieldId) ? current : new Map(current).set(fieldId, { base: value, text: value }),
    );
    setFocusing(fieldId);
  }, []);
  const focusTaken = useCallback(() => setFocusing(null), []);
  const openGroup = useCallback((sectionId: string) => setAsked({ sectionId, origin: document.activeElement }), []);

  const groups = useMemo(() => detailGroups(pack, character), [character, pack]);
  const isOpen = viewerCanEdit && blockedReason === null;
  const commands = useMemo((): AppCommand[] => {
    if (!isOpen) {
      return [];
    }
    const stored = detailsOf(character);
    const command = (id: string, name: string, run: () => void): AppCommand => ({
      id,
      title: t`Change ${name}`,
      section: AppCommandSection.Character,
      effect: AppCommandEffect.Change,
      icon: <Pencil aria-hidden />,
      parameters: noParameters,
      isAvailable: true,
      run,
    });
    return (pack.sheet?.sections ?? []).flatMap((section) => {
      const group = groups.get(section.id);
      if (!group) {
        return [];
      }
      const ofGroup =
        editableFacts(group).length > 0
          ? [command(`character.details.${section.id}`, localize(section.label), () => openGroup(section.id))]
          : [];
      const ofTexts = group.texts.map((field) =>
        command(`character.detail.${field.id}`, localize(field.label), () => {
          const isBeside = section.area === 'start' || section.area === 'side';
          const tab = section.tab ?? (isBeside ? startTabId : null);
          if (tab) {
            onShowSection(tab);
          }
          edit(field.id, stored[field.id] ?? '');
        }),
      );
      return [...ofGroup, ...ofTexts];
    });
  }, [character, edit, groups, isOpen, localize, onShowSection, openGroup, pack, t]);
  useRegisterAppCommands(commands);

  const editor = {
    aliases,
    drafts,
    saving,
    focusing,
    edit,
    changeDraft: (fieldId: string, text: string) =>
      setDrafts((current) => {
        const draft = current.get(fieldId);
        return draft ? new Map(current).set(fieldId, { ...draft, text }) : current;
      }),
    cancel: (fieldId: string) => setDrafts((current) => without(current, fieldId)),
    save: (fieldId: string, name: string) => void save(fieldId, name),
    focusTaken,
    openGroup,
    offerAliases: onOffersAliases,
  };
  const editing: DetailsEditing = !viewerCanEdit
    ? { kind: 'readOnly', aliases }
    : blockedReason
      ? { kind: 'blocked', reason: blockedReason, ...editor }
      : { kind: 'open', ...editor };
  const group = asked && groups.get(asked.sectionId);
  const section = asked && pack.sheet?.sections.find(({ id }) => id === asked.sectionId);

  return (
    <DetailsEditingProvider value={editing}>
      {children}
      {asked && group && section && viewerCanEdit && (
        <DetailsDialog
          title={localize(section.label)}
          group={group}
          stored={detailsOf(character)}
          aliases={aliases}
          canSave={isOpen}
          saveDetails={sendDetails}
          saveAliases={sendAliases}
          onClose={(undone) => {
            setAsked(null);
            offerUndo(localize(section.label), undone);
          }}
          onReturnFocus={() => {
            if (asked.origin instanceof HTMLElement && asked.origin.isConnected) {
              asked.origin.focus();
            }
          }}
        />
      )}
    </DetailsEditingProvider>
  );
}
