import { fixedOptions } from './character-entries.ts';
import { isIconPath } from './icon-path.ts';
import type {
  Choice,
  Entry,
  Grant,
  HeaderLayout,
  PluginPack,
  Prerequisite,
  SheetField,
  SheetHeader,
  SheetSection,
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

function declarationErrors({ ruleOptions = [], additionKinds = [] }: PluginPack): string[] {
  const declaredTwice = (what: string, items: readonly { id: string }[]) =>
    duplicates(items.map((item) => item.id)).map((id) => `${what} '${id}' is declared twice`);
  return [...declaredTwice('rule option', ruleOptions), ...declaredTwice('addition kind', additionKinds)];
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

function changeErrors({ entries, sheet, workflows = [] }: PluginPack): string[] {
  const rests = (sheet?.rests ?? []).map((rest) => rest.id);
  const declared = [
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
  return declared.flatMap(({ choice, owner, isOfCreation }) => {
    if (choice.type !== 'pick' || !choice.changeAt) {
      return [];
    }
    const what = `choice '${choice.id}' of ${owner}`;
    const errors = choice.changeAt
      .filter((rest) => !rests.includes(rest))
      .map((rest) => `${what} changes at the unknown rest '${rest}'`);
    if (!isOfCreation) {
      errors.push(`${what} changes at a rest, which needs a workflow of the kind create`);
    }
    if ((choice.options ?? []).some((option) => grantedChoices(option.grants).length > 0)) {
      errors.push(`${what} changes at a rest and cannot have options that open further choices`);
    }
    return errors;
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
    if (column.blocks.findIndex((block) => 'part' in block && block.part === 'avatar') > 0) {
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
  for (const { id, clears = [], spend } of rests) {
    requireValues(`rest '${id}'`, [...clears, ...Object.values(spend ?? {})]);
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
    for (const fact of view.facts ?? []) {
      if ((fact.format === 'flags') !== (fact.flags !== undefined)) {
        errors.push(`fact '${fact.id}' of the view of '${type}' needs the format flags and flags together`);
      }
    }
  }

  const facets = (pack.facets ?? []).map(({ type, key }) => `${type}.${key}`);
  errors.push(...duplicates(facets).map((facet) => `facet '${facet}' is declared twice`));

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
  return [...errors, ...declarationErrors(pack), ...changeErrors(pack)];
}
