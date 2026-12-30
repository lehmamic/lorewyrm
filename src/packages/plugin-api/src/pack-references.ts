import { fixedOptions } from './character-entries.ts';
import { craftingErrors } from './crafting.ts';
import { changesOf } from './helpers.ts';
import { isIconPath } from './icon-path.ts';
import { rollTableErrors } from './roll-table.ts';
import type {
  Choice,
  Entry,
  FacetDefinition,
  Grant,
  HeaderLayout,
  PluginPack,
  Prerequisite,
  SheetField,
  SheetHeader,
  SheetSection,
  WorkflowField,
} from './v1/schema-types.ts';

const boundWidgets: Partial<Record<SheetField['widget'], string>> = {
  'hit-points': 'resources',
  experience: 'values',
  toggle: 'values',
};

const identityWidgets: readonly SheetField['widget'][] = ['text', 'entries', 'number'];

function requiredValues(prerequisite: Prerequisite): string[] {
  if ('all' in prerequisite) {
    return prerequisite.all.flatMap(requiredValues);
  }
  if ('any' in prerequisite) {
    return prerequisite.any.flatMap(requiredValues);
  }
  if ('not' in prerequisite) {
    return requiredValues(prerequisite.not);
  }
  return 'value' in prerequisite ? [prerequisite.value] : [];
}

function duplicates(ids: readonly string[]): string[] {
  return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
}

function declarationErrors({ ruleOptions = [], additionKinds = [], crafting }: PluginPack): string[] {
  const declaredTwice = (what: string, items: readonly { id: string }[]) =>
    duplicates(items.map((item) => item.id)).map((id) => `${what} '${id}' is declared twice`);
  return [
    ...declaredTwice('rule option', ruleOptions),
    ...declaredTwice('addition kind', additionKinds),
    ...(crafting ? craftingErrors(crafting) : []),
  ];
}

function itemStateErrors(sections: readonly SheetSection[], values: readonly string[]): string[] {
  const fields = sections.flatMap((section) =>
    section.fields.flatMap(({ id, widget, itemState }) =>
      itemState ? [{ what: `field '${id}' of sheet section '${section.id}'`, widget, itemState }] : [],
    ),
  );
  return fields.flatMap(({ what, widget, itemState: { limit } }, index) => [
    ...(widget === 'inventory'
      ? []
      : [`${what} has itemState, which only the widget inventory reads: move it to the inventory field`]),
    ...(index > 0 ? [`${what} is another field with itemState, keep only one on the sheet`] : []),
    ...(!limit || values.includes(limit.resource)
      ? []
      : [`${what} limits its item state by the unknown value '${limit.resource}': declare it in values`]),
  ]);
}

const groupId = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function noteGroupErrors(sections: readonly SheetSection[]): string[] {
  const prefix = 'notes.';
  const bound = new Set<string>();
  return sections.flatMap((section) =>
    section.fields.flatMap(({ id, widget, bind, label }) => {
      if (widget !== 'notes' || !bind.startsWith(prefix)) {
        return [];
      }
      const what = `field '${id}' of sheet section '${section.id}'`;
      const group = bind.slice(prefix.length);
      if (group.length > 64 || !groupId.test(group)) {
        return [
          `${what} is bound to '${bind}': after notes. comes an id of at most 64 lower-case letters, digits and single hyphens`,
        ];
      }
      if (!label) {
        return [`${what} is bound to '${bind}' and has no label, add one that names the note group`];
      }
      if (bound.has(group)) {
        return [`${what} is another field bound to '${bind}', keep each note group only once on the sheet`];
      }
      bound.add(group);
      return [];
    }),
  );
}

function entryTypeErrors({ entryTypes = [] }: PluginPack): string[] {
  return [
    ...duplicates(entryTypes.map(({ type }) => type)).map((type) => `entry type '${type}' is declared twice`),
    ...entryTypes
      .filter(({ icon }) => icon && 'path' in icon && !isIconPath(icon.path))
      .map(({ type }) => `entry type '${type}' has an icon that is no valid SVG path data`),
  ];
}

export function entryFacetErrors(facets: readonly FacetDefinition[]): string[] {
  return facets
    .filter(({ values, entryType }) => values !== undefined && entryType !== undefined)
    .map(({ type, key }) => `facet '${type}.${key}' has values and entryType, use only one`);
}

function relationErrors({ entryViews = {}, facets = [] }: PluginPack): string[] {
  return Object.entries(entryViews).flatMap(([type, { relations = [] }]) => [
    ...duplicates(relations.map(({ facet }) => facet)).map(
      (facet) => `relation '${facet}' of the view of '${type}' is declared twice`,
    ),
    ...relations.flatMap(({ facet, reverse }) => {
      const what = `relation '${facet}' of the view of '${type}'`;
      const declared = facets.find((candidate) => candidate.type === type && candidate.key === facet);
      if (!declared) {
        return [`${what} needs the facet '${type}.${facet}'`];
      }
      return reverse && declared.entryType === undefined ? [`${what} has reverse, so its facet needs entryType`] : [];
    }),
  ]);
}

export function contentsErrors(entries: readonly Entry[]): string[] {
  const current = new Map(entries.flatMap(({ id, replaces = [] }) => replaces.map((former) => [former, id] as const)));
  const currentId = (id: string) => current.get(id) ?? id;
  return entries.flatMap(({ id, contents = [] }) => {
    const parts = contents.map(({ entry }) => currentId(entry));
    return [
      ...(parts.includes(id) ? [`entry '${id}' holds itself, take it out of its contents`] : []),
      ...duplicates(parts).map((part) => `entry '${id}' holds '${part}' twice, name it once with the whole quantity`),
    ];
  });
}

function grantedChoices(grants: readonly Grant[] = []): Choice[] {
  return grants.flatMap((grant) => (grant.type === 'choice' ? [grant.choice] : []));
}

function withNested(choices: readonly Choice[]): Choice[] {
  return choices.flatMap((choice) => [
    choice,
    ...withNested(fixedOptions(choice).flatMap((option) => grantedChoices(option.grants))),
  ]);
}

function entryChoices({ choices = [], grants, progression }: Entry): Choice[] {
  const steps = progression?.steps ?? [];
  return withNested([
    ...choices,
    ...grantedChoices(grants),
    ...steps.flatMap((step) => [...(step.choices ?? []), ...grantedChoices(step.grants)]),
  ]);
}

type DeclaredChoice = { choice: Choice; owner: string; isOfCreation: boolean };

function declaredChoices({ entries, workflows = [] }: PluginPack): DeclaredChoice[] {
  return [
    ...entries.flatMap((entry) =>
      entryChoices(entry).map((choice) => ({ choice, owner: `entry '${entry.id}'`, isOfCreation: true })),
    ),
    ...workflows.flatMap((workflow) =>
      workflow.steps.flatMap((step) =>
        withNested(step.choices ?? []).map((choice) => ({
          choice,
          owner: `step '${step.id}' of workflow '${workflow.id}'`,
          isOfCreation: workflow.kind === 'create',
        })),
      ),
    ),
  ];
}

function describeChoice({ choice, owner }: DeclaredChoice): string {
  return `choice '${choice.id}' of ${owner}`;
}

function opensOnlyPicksAndAssignments(choice: Choice): boolean {
  return withNested([choice])
    .slice(1)
    .every(({ type }) => type === 'pick' || type === 'assign');
}

function occasionErrors(what: string, choice: Choice, { sheet, workflows = [] }: PluginPack): string[] {
  const rests = (sheet?.rests ?? []).map((rest) => rest.id);
  if (choice.type !== 'pick' || !choice.changes) {
    return changesOf(choice)
      .filter(({ at }) => !rests.includes(at))
      .map(({ at }) => `${what} changes at the unknown rest '${at}'`);
  }
  const advances = workflows.filter((workflow) => workflow.kind === 'advance').map((workflow) => workflow.id);
  const occasions = choice.changes.map(({ at }) => at);
  return [
    ...duplicates(occasions).map((at) => `${what} names '${at}' twice in changes`),
    ...[...new Set(occasions)].flatMap((at) => {
      if (rests.includes(at) && advances.includes(at)) {
        return [`${what} changes at '${at}', which is a rest and a workflow`];
      }
      return rests.includes(at) || advances.includes(at)
        ? []
        : [`${what} changes at '${at}', which is no rest of the sheet and no workflow of the kind advance`];
    }),
  ];
}

function changeErrors(pack: PluginPack): string[] {
  return declaredChoices(pack).flatMap((declared) => {
    const { choice, isOfCreation } = declared;
    if (changesOf(choice).length === 0) {
      return [];
    }
    const what = describeChoice(declared);
    const errors = occasionErrors(what, choice, pack);
    if (!isOfCreation) {
      const change = choice.type === 'pick' && choice.changeAt ? 'changes at a rest' : 'can change';
      errors.push(`${what} ${change}, which needs a workflow of the kind create`);
    }
    if (!opensOnlyPicksAndAssignments(choice)) {
      errors.push(`${what} can change, so its options can only open choices of the type pick or assign`);
    }
    return errors;
  });
}

function entryLevelErrors({ workflows = [] }: PluginPack): string[] {
  const leveled = workflows.flatMap(({ entryLevels, ...workflow }) =>
    entryLevels ? [{ ...workflow, choice: entryLevels.choice }] : [],
  );
  return leveled.flatMap(({ id, kind, steps, choice: rising }, index) => [
    ...(kind === 'advance' ? [] : [`workflow '${id}' has entryLevels, which needs the kind advance`]),
    ...(index > 0 ? [`workflow '${id}' is another workflow with entryLevels, keep it on only one`] : []),
    ...steps.flatMap((step) =>
      (step.choices ?? [])
        .filter((choice) => choice.id === rising && !picksOneEntry(choice))
        .map(
          () =>
            `choice '${rising}' of step '${step.id}' of workflow '${id}' decides which entry rises, so it must be of the type pick with count 1 and from`,
        ),
    ),
  ]);
}

function picksOneEntry(choice: Choice): boolean {
  return choice.type === 'pick' && choice.count === 1 && choice.from !== undefined;
}

function featureErrors(pack: PluginPack): string[] {
  const entries = new Set(pack.entries.map((entry) => entry.id));
  return declaredChoices(pack).flatMap((declared) => {
    const { choice } = declared;
    const features = [choice.feature, ...changesOf(choice).map((change) => change.feature)];
    return [...new Set(features)]
      .filter((feature) => feature !== undefined && !entries.has(feature))
      .map((feature) => `${describeChoice(declared)} names the feature '${feature}', which the pack does not have`);
  });
}

function offerOf(choice: Choice): string {
  if (choice.type !== 'pick') {
    return choice.type;
  }
  const sorted = (items: readonly string[] | undefined) => (items ? [...items].sort() : null);
  const { types, tags, anyTags, ids, exceptIds } = choice.from ?? {};
  return JSON.stringify([
    sorted(choice.options?.map((option) => option.id)),
    choice.from ? [types, tags, anyTags, ids, exceptIds].map(sorted) : null,
  ]);
}

function listErrors(pack: PluginPack): string[] {
  const firstOfList = new Map<string, DeclaredChoice>();
  return declaredChoices(pack).flatMap((declared) => {
    const { choice } = declared;
    if (choice.type !== 'pick' || choice.list === undefined) {
      return [];
    }
    const first = firstOfList.get(choice.list);
    if (!first) {
      firstOfList.set(choice.list, declared);
      return [];
    }
    return offerOf(first.choice) === offerOf(choice)
      ? []
      : [
          `choices of the list '${choice.list}' offer different options: ${describeChoice(first)} and ${describeChoice(declared)}`,
        ];
  });
}

function headerColumns(layout: HeaderLayout) {
  return layout.rows.flatMap((row) => row.columns);
}

export function layoutSectionIds(layout: HeaderLayout): string[] {
  return headerColumns(layout)
    .flatMap((column) => column.blocks)
    .flatMap((block) => ('section' in block ? [block.section] : []));
}

function layoutErrors({ identity, progress, hitPoints, atZero, core }: SheetHeader, layout: HeaderLayout): string[] {
  const columns = headerColumns(layout);
  const columnIds = columns.map((column) => column.id);
  const sections = layoutSectionIds(layout);
  const parts = columns.flatMap((column) => column.blocks).flatMap((block) => ('part' in block ? [block.part] : []));
  const errors = [
    ...duplicates(sections).map((id) => `sheet section '${id}' is placed twice in the sheet header layout`),
    ...duplicates(parts).map((part) => `part '${part}' is placed twice in the sheet header layout`),
    ...duplicates(columnIds).map((id) => `sheet header column '${id}' is declared twice`),
  ];
  const card = [
    ['hitPoints', hitPoints],
    ['atZero', atZero],
  ] as const;
  for (const [place, id] of card) {
    if (id !== undefined && sections.includes(id)) {
      errors.push(
        `sheet section '${id}' is in the sheet header at ${place}, which the layout places as the part hitPoints`,
      );
    }
  }
  if (parts.includes('hitPoints') && hitPoints === undefined) {
    errors.push('sheet header layout places the part hitPoints, which needs hitPoints');
  }
  if (core !== undefined) {
    errors.push('sheet header cannot have core together with layout, which places those sections itself');
  }
  const named = [
    ['identity', identity],
    ['progress', progress],
  ] as const;
  for (const [place, id] of named) {
    if (id !== undefined && !sections.includes(id)) {
      errors.push(`sheet section '${id}' is in the sheet header at ${place} but not in its layout`);
    }
  }
  if (hitPoints !== undefined && !parts.includes('hitPoints')) {
    errors.push(
      `sheet section '${hitPoints}' is in the sheet header at hitPoints but its layout has no part hitPoints`,
    );
  }
  const { compact } = layout;
  if (compact && (compact.length !== new Set(columnIds).size || !columnIds.every((id) => compact.includes(id)))) {
    errors.push('compact of the sheet header layout must name every column exactly once');
  }
  for (const column of columns) {
    if (column.blocks.slice(1).some((block) => 'part' in block && block.part === 'avatar')) {
      errors.push(`part avatar must be the first block of sheet header column '${column.id}'`);
    }
  }
  return errors;
}

function headerErrors(header: SheetHeader, sections: readonly SheetSection[]): string[] {
  const { identity, progress, hitPoints, atZero, core = [], layout } = header;
  const placed = [identity, progress, hitPoints, atZero, ...core].filter((id) => id !== undefined);
  const sectionOf = (id: string | undefined) => sections.find((section) => section.id === id);
  const errors = duplicates(placed).map((id) => `sheet section '${id}' is placed twice in the sheet header`);
  for (const id of new Set([...placed, ...(layout ? layoutSectionIds(layout) : [])])) {
    const section = sectionOf(id);
    if (!section) {
      errors.push(`sheet header places the unknown section '${id}'`);
    } else if (section.tab !== undefined) {
      errors.push(`sheet section '${id}' is in the sheet header and cannot be on a tab`);
    }
  }

  if (atZero !== undefined && hitPoints === undefined) {
    errors.push(`sheet section '${atZero}' is in the sheet header at atZero, which needs hitPoints`);
  }
  const points = sectionOf(hitPoints);
  if (points && points.fields.filter((field) => field.widget === 'hit-points').length !== 1) {
    errors.push(
      `sheet section '${points.id}' is in the sheet header at hitPoints and needs exactly one field of the widget hit-points`,
    );
  }
  for (const field of sectionOf(identity)?.fields ?? []) {
    if (!identityWidgets.includes(field.widget)) {
      errors.push(
        `field '${field.id}' of sheet section '${identity}' is in the sheet header at identity, which takes only text, entries and number`,
      );
    } else if (field.edit !== undefined) {
      errors.push(
        `field '${field.id}' of sheet section '${identity}' is in the sheet header at identity, which cannot be edited`,
      );
    }
  }
  if (layout) {
    errors.push(...layoutErrors(header, layout));
  }
  return errors;
}

function iconErrors(what: string, { icons = {} }: SheetField): string[] {
  return Object.entries(icons)
    .filter(([, icon]) => 'path' in icon && !isIconPath(icon.path))
    .map(([id]) => `${what} has an icon for '${id}' that is no valid SVG path data`);
}

function headerSectionIds({ sheet }: PluginPack): string[] {
  const { identity, progress, hitPoints, atZero, core = [], layout }: SheetHeader = sheet?.header ?? {};
  const named = [identity, progress, hitPoints, atZero, ...core].filter((id) => id !== undefined);
  const inArea = (sheet?.sections ?? []).filter(({ area, tab }) => area === 'header' && !tab).map(({ id }) => id);
  return [...named, ...(layout ? layoutSectionIds(layout) : []), ...inArea];
}

function previewSectionErrors(pack: PluginPack): string[] {
  const previewed = new Set(pack.workflows?.flatMap(({ preview }) => preview ?? []));
  const inHeader = headerSectionIds(pack);
  return (pack.sheet?.sections ?? []).flatMap(({ id, area, tab, fields }) => {
    if (area !== 'preview') {
      return [];
    }
    const what = `sheet section '${id}' has the area preview`;
    return [
      ...(tab === undefined ? [] : [`${what} and cannot be on a tab`]),
      ...(inHeader.includes(id) ? [`${what} and cannot be in the sheet header`] : []),
      ...(previewed.has(id) ? [] : [`${what}, so name it in the preview of a workflow`]),
      ...fields.flatMap(({ id: field, widget, table }) => [
        ...(widget === 'notes' || widget === 'aliases'
          ? [`${what} and cannot have field '${field}' of the widget ${widget}`]
          : []),
        ...(table ? [`${what} and cannot have field '${field}' with table`] : []),
      ]),
    ];
  });
}

function detailSectionErrors(what: string, { id, section }: WorkflowField, pack: PluginPack): string[] {
  if (section === undefined) {
    return [];
  }
  const named = pack.sheet?.sections.find((candidate) => candidate.id === section);
  if (!named) {
    return [`${what} names the unknown section '${section}', name a section of the sheet`];
  }
  const errors: string[] = [];
  if (named.area === 'preview') {
    return [`${what} is in the section '${section}', which is not on the sheet: name a section of the sheet`];
  }
  const bind = `data.details.${id}`;
  if (!named.fields.some((field) => field.bind === bind)) {
    errors.push(
      `${what} is in the section '${section}', which does not list it: add a field with bind '${bind}' to that section`,
    );
  }
  if (headerSectionIds(pack).includes(section)) {
    errors.push(
      `${what} is in the section '${section}', which is in the sheet header: name a section outside the header`,
    );
  }
  return errors;
}

function detailErrors(pack: PluginPack): string[] {
  return (pack.workflows ?? []).flatMap((workflow) => {
    const fields = workflow.steps.flatMap((step) => (step.fields ?? []).map((field) => ({ step, field })));
    const errors = fields.flatMap(({ step, field }) =>
      detailSectionErrors(`field '${field.id}' of step '${step.id}' of workflow '${workflow.id}'`, field, pack),
    );
    if (workflow.kind !== 'create') {
      return errors;
    }
    const sectioned = new Set(fields.flatMap(({ field }) => (field.section === undefined ? [] : [field.id])));
    const twice = duplicates(fields.map(({ field }) => field.id)).filter((id) => sectioned.has(id));
    return [
      ...errors,
      ...twice.map(
        (id) =>
          `field '${id}' of workflow '${workflow.id}' has a section and is declared twice, give it an id that no other field of the workflow has`,
      ),
    ];
  });
}

function aliasesErrors(pack: PluginPack): string[] {
  const inHeader = headerSectionIds(pack);
  const widgets = (pack.sheet?.sections ?? []).flatMap((section) =>
    section.fields.filter((field) => field.widget === 'aliases').map((field) => ({ section, field })),
  );
  return widgets.flatMap(({ section, field }, index) => {
    const what = `field '${field.id}' of sheet section '${section.id}'`;
    const errors: string[] = [];
    if (field.bind !== 'aliases') {
      errors.push(`${what} must be bound to aliases`);
    }
    if (inHeader.includes(section.id)) {
      errors.push(`${what} is in the sheet header, which cannot show aliases: move it to a section outside the header`);
    }
    if (index > 0) {
      errors.push(`${what} is another field of the widget aliases, keep only one on the sheet`);
    }
    return errors;
  });
}

function tableErrors({ sheet }: PluginPack): string[] {
  const errors: string[] = [];
  let tables = 0;
  for (const section of sheet?.sections ?? []) {
    for (const { id, widget, table, facts, groupLabels, roleLabels } of section.fields) {
      const what = `field '${id}' of sheet section '${section.id}'`;
      const isPreview = section.area === 'preview';
      if (roleLabels !== undefined && !table && !isPreview) {
        errors.push(`${what} has roleLabels, which needs table or a section of the area preview`);
      }
      if (!table || isPreview) {
        continue;
      }
      if (widget !== 'entries') {
        errors.push(`${what} has table, which only the widget entries reads`);
      }
      if (facts !== undefined) {
        errors.push(`${what} has table, which cannot be used together with facts`);
      }
      if (groupLabels !== undefined) {
        errors.push(`${what} has table, which cannot be used together with groupLabels`);
      }
      tables += 1;
      if (tables > 1) {
        errors.push(`${what} is another field with table, keep only one on the sheet`);
      }
    }
  }
  return errors;
}

export function packReferenceErrors(pack: PluginPack): string[] {
  const errors: string[] = [];
  const requireUnique = (what: string, items: readonly { id: string }[]) =>
    errors.push(...duplicates(items.map((item) => item.id)).map((id) => `${what} '${id}' is declared twice`));

  const values = ['level', ...Object.keys(pack.values ?? {})];
  const requireValues = (what: string, keys: readonly string[]) =>
    errors.push(...keys.filter((key) => !values.includes(key)).map((key) => `${what} uses the unknown value '${key}'`));

  const tabs = pack.sheet?.tabs ?? [];
  const sections = pack.sheet?.sections ?? [];
  requireUnique('sheet tab', tabs);
  requireUnique('sheet section', sections);
  requireUnique('action group', pack.sheet?.actionGroups ?? []);
  for (const section of sections) {
    if (section.tab !== undefined && !tabs.some((tab) => tab.id === section.tab)) {
      errors.push(`sheet section '${section.id}' is on the unknown tab '${section.tab}'`);
    }
    requireUnique(`field of sheet section '${section.id}'`, section.fields);
    for (const field of section.fields) {
      errors.push(...iconErrors(`field '${field.id}' of sheet section '${section.id}'`, field));
      if (field.widget === 'pool-roller' && field.action?.type !== 'pool') {
        errors.push(`field '${field.id}' of sheet section '${section.id}' needs an action of type pool`);
      }
      const scope = boundWidgets[field.widget];
      if (scope) {
        const what = `field '${field.id}' of sheet section '${section.id}'`;
        if (field.bind.startsWith(`${scope}.`)) {
          requireValues(what, [field.bind.slice(scope.length + 1)]);
        } else {
          errors.push(`${what} must be bound to ${scope}`);
        }
      }
    }
  }

  errors.push(...itemStateErrors(sections, values));
  errors.push(...noteGroupErrors(sections));

  if (pack.sheet?.header) {
    errors.push(...headerErrors(pack.sheet.header, sections));
  }

  const pages = pack.sheet?.print?.pages ?? [];
  requireUnique(
    'print block',
    pages.flatMap((page) => page.blocks),
  );
  errors.push(
    ...pages.flatMap((page) =>
      page.blocks
        .filter(({ x, y, width, height }) => x + width > page.width || y + height > page.height)
        .map(({ id }) => `print block '${id}' is outside its page`),
    ),
  );

  const rests = pack.sheet?.rests ?? [];
  requireUnique('rest', rests);
  for (const { id, clears = [], spend, spends = [] } of rests) {
    const spent = [...(spend ? [spend] : []), ...spends];
    requireValues(`rest '${id}'`, [...clears, ...spent.flatMap((kind) => Object.values(kind))]);
    errors.push(
      ...duplicates(spent.map(({ resource }) => resource)).map(
        (resource) => `rest '${id}' spends the resource '${resource}' twice, name it once in spends`,
      ),
    );
  }

  const workflows = pack.workflows ?? [];
  requireUnique('workflow', workflows);
  for (const workflow of workflows) {
    requireUnique(`step of workflow '${workflow.id}'`, workflow.steps);
    requireValues(`workflow '${workflow.id}'`, workflow.when ? requiredValues(workflow.when) : []);
    for (const step of workflow.steps) {
      requireUnique(`field of step '${step.id}' of workflow '${workflow.id}'`, step.fields ?? []);
    }
    for (const preview of workflow.preview ?? []) {
      if (!sections.some((section) => section.id === preview)) {
        errors.push(`workflow '${workflow.id}' previews the unknown sheet section '${preview}'`);
      }
    }
  }
  if (workflows.filter((workflow) => workflow.kind === 'create').length > 1) {
    errors.push('only one workflow can be of kind create');
  }

  const lootTypes = pack.loot?.entryTypes ?? [];
  errors.push(...duplicates(lootTypes).map((type) => `loot entry type '${type}' is declared twice`));

  for (const [type, view] of Object.entries(pack.entryViews ?? {})) {
    requireUnique(`fact of the view of '${type}'`, view.facts ?? []);
    requireUnique(`badge of the view of '${type}'`, view.badges ?? []);
    requireUnique(`score of the view of '${type}'`, view.scores ?? []);
    requireUnique(`group of the view of '${type}'`, view.groups ?? []);
    for (const fact of view.facts ?? []) {
      if ((fact.format === 'flags') !== (fact.flags !== undefined)) {
        errors.push(`fact '${fact.id}' of the view of '${type}' needs the format flags and flags together`);
      }
      if ((fact.format === 'price') !== (fact.currencies !== undefined)) {
        errors.push(`fact '${fact.id}' of the view of '${type}' needs the format price and currencies together`);
      }
    }
    for (const badge of view.badges ?? []) {
      if (badge.entry !== undefined && badge.description !== undefined) {
        errors.push(`badge '${badge.id}' of the view of '${type}' has entry and description, use only one`);
      }
    }
  }

  const facets = (pack.facets ?? []).map(({ type, key }) => `${type}.${key}`);
  errors.push(...duplicates(facets).map((facet) => `facet '${facet}' is declared twice`));
  errors.push(...entryFacetErrors(pack.facets ?? []), ...relationErrors(pack), ...entryTypeErrors(pack));

  const fields = pack.statblock?.fields ?? [];
  requireUnique(
    'stat block field',
    fields.flatMap((field) => (field.marks ? [field, field.marks] : [field])),
  );
  for (const field of fields) {
    const options = field.options ?? [];
    requireUnique(`option of stat block field '${field.id}'`, options);
    if (['select', 'scores', 'rows'].includes(field.widget) && options.length === 0) {
      errors.push(`stat block field '${field.id}' needs options`);
    }
    if (field.widget === 'select' && field.default !== undefined && !options.some(({ id }) => id === field.default)) {
      errors.push(`stat block field '${field.id}' has the unknown default '${field.default}'`);
    }
    if (field.marks && field.widget !== 'scores') {
      errors.push(`stat block field '${field.id}' can only have marks with the widget scores`);
    }
  }
  return [
    ...errors,
    ...declarationErrors(pack),
    ...changeErrors(pack),
    ...entryLevelErrors(pack),
    ...featureErrors(pack),
    ...listErrors(pack),
    ...detailErrors(pack),
    ...previewSectionErrors(pack),
    ...aliasesErrors(pack),
    ...tableErrors(pack),
    ...contentsErrors(pack.entries),
    ...rollTableErrors(pack.entries),
  ];
}

export function changeConflictErrors(data: unknown): string[] {
  if (Array.isArray(data)) {
    return data.flatMap(changeConflictErrors);
  }
  if (typeof data !== 'object' || data === null) {
    return [];
  }
  const nested = Object.values(data).flatMap(changeConflictErrors);
  return 'type' in data && data.type === 'pick' && 'id' in data && 'changeAt' in data && 'changes' in data
    ? [`choice '${String(data.id)}' has changes and changeAt, use only changes`, ...nested]
    : nested;
}
