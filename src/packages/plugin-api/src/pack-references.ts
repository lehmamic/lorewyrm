import type { PluginPack, Prerequisite, SheetField } from './v1/schema-types.ts';

const boundWidgets: Partial<Record<SheetField['widget'], string>> = {
  'hit-points': 'resources',
  experience: 'values',
  toggle: 'values',
};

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
  for (const section of sections) {
    if (section.tab !== undefined && !tabs.some((tab) => tab.id === section.tab)) {
      errors.push(`sheet section '${section.id}' is on the unknown tab '${section.tab}'`);
    }
    requireUnique(`field of sheet section '${section.id}'`, section.fields);
    for (const field of section.fields) {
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
  return [...errors, ...declarationErrors(pack)];
}
