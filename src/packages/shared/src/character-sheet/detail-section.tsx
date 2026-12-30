import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import {
  Alert,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Tone,
} from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack, SheetSection } from '@lorewyrm/plugin-api';

import { detailsOf } from '../details/changed-details';
import {
  type DetailFact,
  type DetailField,
  type DetailGroup,
  editableFacts,
  sheetFieldOf,
} from '../details/detail-groups';
import { EditableText } from '../details/editable-text';
import { ChangePencil } from '../features/change-pencil';
import { PluginText } from '../links/plugin-text';
import { useMeasures } from '../measures/use-measures';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { valueLabel } from '../rule-engine/value-label';
import { ValueName } from '../rule-engine/value-name';
import { bindValue, boundKey } from './bind-value';
import { boundText } from './bound-text';
import { DetailBody, FactValue } from './detail-section.styled';
import { useDetailsEditing, useSheetDetailGroups } from './details-editing-context';
import { shownFields } from './sheet-content';
import type { CharacterSheetData } from './use-character-sheet';
import { missingValue } from './widgets/widget-props';

export function BlockedNotice() {
  const { t } = useLingui();
  const editing = useDetailsEditing();

  if (editing.kind !== 'blocked') {
    return null;
  }
  const reasons = {
    openWorkflow: t`These details cannot be changed while there are changes that are not finished.`,
    migration: t`These details cannot be changed until the character is converted to the new version of the rules.`,
    former: t`These details cannot be changed for a dead or retired character.`,
  };
  return <Alert tone={Tone.Info} title={reasons[editing.reason]} />;
}

function collapsedText(group: DetailGroup, section: SheetSection, localize: ReturnType<typeof useLocalize>) {
  const [text, ...more] = group.texts;
  const isAlone = text && more.length === 0 && group.facts.length === 0;
  return isAlone && localize(text.label) === localize(section.label) ? text : null;
}

export function DetailAction({ section, character }: { section: SheetSection; character: CharacterDraft }) {
  const editing = useDetailsEditing();
  const { groups, pencils } = useSheetDetailGroups();
  const localize = useLocalize();
  const group = groups.get(section.id);

  if (!group || editing.kind !== 'open') {
    return null;
  }
  const text = collapsedText(group, section, localize);
  if (text) {
    const value = detailsOf(character)[text.id] ?? '';
    return value.trim() && !editing.drafts.has(text.id) ? (
      <span ref={pencils.get(section.id)}>
        <ChangePencil name={localize(text.label)} onClick={() => editing.edit(text.id, value)} />
      </span>
    ) : null;
  }
  const openDialog = () => {
    pencils.get(section.id)?.current?.querySelector('button')?.focus();
    editing.openGroup(section.id);
  };
  return editableFacts(group).length > 0 ? (
    <span ref={pencils.get(section.id)}>
      <ChangePencil name={localize(section.label)} onClick={openDialog} />
    </span>
  ) : null;
}

type DetailGroupBodyProps = {
  section: SheetSection;
  pack: PluginPack;
  character: CharacterDraft;
  data: CharacterSheetData;
  children?: ReactNode;
};

export function DetailGroupBody({ section, pack, character, data, children }: DetailGroupBodyProps) {
  const { t } = useLingui();
  const editing = useDetailsEditing();
  const { groups, details, pencils } = useSheetDetailGroups();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const group = groups.get(section.id)!;
  const shown = new Set(shownFields(section.fields, { character, data, find, details }));
  const facts = group.facts.filter((fact) => shown.has(sheetFieldOf(fact)));
  const texts = group.texts.filter(({ sheetField }) => shown.has(sheetField));
  const stored = detailsOf(character);
  const collapsed = collapsedText(group, section, localize);

  const factOf = (fact: DetailFact) => {
    switch (fact.kind) {
      case 'detail': {
        const value = stored[fact.field.id] ?? '';
        const option = fact.field.options?.find(({ id }) => id === value);
        return {
          id: fact.field.sheetField.id,
          label: localize(fact.field.label),
          value: <FactValue>{option ? localize(option.label) : value.trim() ? value : missingValue}</FactValue>,
        };
      }
      case 'aliases':
        return {
          id: fact.field.id,
          label: fact.field.label ? localize(fact.field.label) : t`Further names`,
          value: <FactValue>{details?.aliases.join(', ') || missingValue}</FactValue>,
        };
      case 'rule': {
        const { field } = fact;
        const bound = bindValue(field.bind, { character, stats: data.stats });
        const measured = measures.labelled({
          label: field.label ? localize(field.label) : valueLabel(pack, boundKey(field.bind), localize),
          value: boundText(field, bound, pack, localize) ?? missingValue,
        });
        return {
          id: field.id,
          label: (
            <ValueName pack={pack} valueKey={boundKey(field.bind)}>
              {measured.label}
            </ValueName>
          ),
          value: (
            <FactValue>
              <PluginText>{measured.value}</PluginText>
            </FactValue>
          ),
        };
      }
    }
  };

  const textOf = (field: DetailField) => {
    const value = stored[field.id] ?? '';
    const draft = editing.kind === 'readOnly' ? undefined : editing.drafts.get(field.id);
    const name = localize(field.label);
    const editor = editing.kind === 'readOnly' ? null : editing;
    return (
      <EditableText
        key={field.id}
        name={name}
        value={value}
        draft={draft ?? null}
        isMarkdown={field.isMarkdown}
        maxLength={field.maxLength}
        canEdit={editing.kind === 'open'}
        canSave={editing.kind === 'open'}
        isSaving={editor?.saving.has(field.id) ?? false}
        takesFocus={editor?.focusing === field.id}
        emptyText={missingValue}
        hidesName={field === collapsed}
        outsidePencil={field === collapsed && value.trim() ? pencils.get(section.id) : undefined}
        onFocusTaken={() => editor?.focusTaken()}
        onEdit={() => editor?.edit(field.id, value)}
        onChange={(text) => editor?.changeDraft(field.id, text)}
        onCancel={() => editor?.cancel(field.id)}
        onSave={() => editor?.save(field.id, name)}
      />
    );
  };

  return (
    <DetailBody>
      {facts.length > 0 && (
        <DescriptionList>
          {facts.map(factOf).map(({ id, label, value }) => (
            <DescriptionItem key={id}>
              <DescriptionTerm>
                <FactValue>{label}</FactValue>
              </DescriptionTerm>
              <DescriptionDetails>{value}</DescriptionDetails>
            </DescriptionItem>
          ))}
        </DescriptionList>
      )}
      {texts.map(textOf)}
      {children}
    </DetailBody>
  );
}
