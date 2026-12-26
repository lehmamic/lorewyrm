import type {
  CharacterDraft,
  LocalizedText,
  PluginPack,
  SheetField,
  WorkflowField,
  WorkflowFieldOption,
} from '@lorewyrm/plugin-api';

import { isPlayerText } from '../character-sheet/detail-text';
import { visibleSteps } from '../workflows/visible-steps';

export type DetailField = {
  id: string;
  label: LocalizedText;
  isLong: boolean;
  isMarkdown: boolean;
  maxLength?: number;
  options?: WorkflowFieldOption[];
  sheetField: SheetField;
};

export type DetailFact =
  { kind: 'detail'; field: DetailField } | { kind: 'aliases'; field: SheetField } | { kind: 'rule'; field: SheetField };

export type DetailGroup = { sectionId: string; facts: DetailFact[]; texts: DetailField[]; others: SheetField[] };

const highestLength = 20_000;

export const sheetFieldOf = (fact: DetailFact): SheetField =>
  fact.kind === 'detail' ? fact.field.sheetField : fact.field;

function sectionedFields(pack: PluginPack, character: CharacterDraft): ReadonlyMap<string, WorkflowField> {
  const create = pack.workflows?.find(({ kind }) => kind === 'create');
  const steps = create ? visibleSteps(create, character) : [];
  const fields = steps.flatMap((step) => step.fields ?? []).filter(({ section }) => section !== undefined);
  return new Map(fields.map((field) => [`data.details.${field.id}`, field]));
}

function detailField(field: WorkflowField, sheetField: SheetField): DetailField {
  return {
    id: field.id,
    label: sheetField.label ?? field.label,
    isLong: field.multiline === true && !field.options,
    isMarkdown: sheetField.widget === 'markdown',
    maxLength: field.maxLength ?? highestLength,
    options: field.options,
    sheetField,
  };
}

export function detailGroups(pack: PluginPack, character: CharacterDraft): ReadonlyMap<string, DetailGroup> {
  const fields = sectionedFields(pack, character);
  const groups = new Map<string, DetailGroup>();

  for (const section of pack.sheet?.sections ?? []) {
    const group: DetailGroup = { sectionId: section.id, facts: [], texts: [], others: [] };
    for (const sheetField of section.fields) {
      const found = fields.get(sheetField.bind);
      if (found?.section === section.id) {
        const field = detailField(found, sheetField);
        if (field.isLong) {
          group.texts.push(field);
        } else {
          group.facts.push({ kind: 'detail', field });
        }
      } else if (sheetField.widget === 'aliases') {
        group.facts.push({ kind: 'aliases', field: sheetField });
      } else if (sheetField.widget === 'text' && !isPlayerText(sheetField.bind)) {
        group.facts.push({ kind: 'rule', field: sheetField });
      } else {
        group.others.push(sheetField);
      }
    }
    if (group.texts.length > 0 || group.facts.some(({ kind }) => kind !== 'rule')) {
      groups.set(section.id, group);
    }
  }
  return groups;
}

export function editableFacts({ facts }: DetailGroup): DetailFact[] {
  return facts.filter(({ kind }) => kind !== 'rule');
}

export function ownFields(groups: ReadonlyMap<string, DetailGroup>): ReadonlySet<SheetField> {
  return new Set(
    [...groups.values()].flatMap((group) => [
      ...editableFacts(group).map(sheetFieldOf),
      ...group.texts.map(({ sheetField }) => sheetField),
    ]),
  );
}

export function ruleFields(groups: ReadonlyMap<string, DetailGroup>): ReadonlySet<SheetField> {
  return new Set(
    [...groups.values()].flatMap(({ facts }) => facts.filter(({ kind }) => kind === 'rule').map(sheetFieldOf)),
  );
}
