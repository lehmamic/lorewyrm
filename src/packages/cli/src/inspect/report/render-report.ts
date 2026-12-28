import { createHash } from 'node:crypto';

import colors from '@lorewyrm/design-system/tokens/colors.css?raw';
import focus from '@lorewyrm/design-system/tokens/focus.css?raw';
import primitives from '@lorewyrm/design-system/tokens/primitives.css?raw';
import spacing from '@lorewyrm/design-system/tokens/spacing.css?raw';
import typography from '@lorewyrm/design-system/tokens/typography.css?raw';
import type { ContentSource, Entry } from '@lorewyrm/plugin-api';

import type { ChangedItem, ListedItem, PackageComparison } from '../compare-packages.ts';
import type { ReferenceComparison, ReferenceList } from '../compare-reference.ts';
import { type Gap, gapTitles } from '../gaps.ts';
import {
  entriesOf,
  hasBookContent,
  type InspectedPackage,
  nameOf,
  PackageKind,
  textIn,
  textsOf,
} from '../inspected-package.ts';
import type { PluginFunctions } from '../plugin-functions.ts';
import type { EntryIndex, OwnedChoice, OwnedLevel, Relations } from '../relations.ts';
import { type Html, html, trusted } from './html.ts';
import styles from './report.css?raw';
import script from './report-client.js?raw';

export type Report = {
  inspected: InspectedPackage;
  context: InspectedPackage[];
  isPluginKnown: boolean;
  index: EntryIndex;
  relations: Relations;
  gaps: Gap[];
  functions?: PluginFunctions;
  reference?: ReferenceComparison;
  comparison?: PackageComparison;
};

const Tone = { Error: 'error' as Tone, Hint: 'hint' as Tone, Ok: 'ok' as Tone };
type Tone = 'error' | 'hint' | 'ok';

const icons = trusted(`<svg width="0" height="0" aria-hidden="true"><defs>
<symbol id="icon-error" viewBox="0 0 16 16"><path fill="currentColor" d="M5 1h6l4 4v6l-4 4H5l-4-4V5zm2.2 3v5h1.6V4zm0 6.4V12h1.6v-1.6z"/></symbol>
<symbol id="icon-hint" viewBox="0 0 16 16"><path fill="currentColor" d="M8 1l7.5 14H.5zm-.8 5v4.6h1.6V6zm0 5.6v1.6h1.6v-1.6z"/></symbol>
<symbol id="icon-ok" viewBox="0 0 16 16"><path fill="none" stroke="currentColor" stroke-width="2" d="M2.5 8.5l3.5 3.5 7.5-8"/></symbol>
</defs></svg>`);

const lightTheme = /:root\[data-theme='light'\][^{}]*\{([^}]*)\}/;

function reportStyles(): string {
  const light = lightTheme.exec(colors)?.[1];
  if (!light) {
    throw new Error('The design tokens have no light theme.');
  }
  return [
    primitives,
    colors.replace(lightTheme, ''),
    `@media (prefers-color-scheme: light) {\n:root {${light}}\n}`,
    typography,
    spacing,
    focus,
    styles,
  ].join('\n');
}

export function holdsBookContent({ inspected, context, comparison }: Report): boolean {
  return [inspected, ...context].some(hasBookContent) || (comparison?.base.hasBookContent ?? false);
}

function hashOf(text: string): string {
  return `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
}

export function countOf(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

function status(tone: Tone, text: Html | string): Html {
  return html`<span class="status is-${tone}"
    ><svg class="icon" aria-hidden="true"><use href="#icon-${tone}" /></svg><span>${text}</span></span
  >`;
}

function gapStatus(gap: Gap): Html {
  return status(gap.isHint ? Tone.Hint : Tone.Error, `${gapTitles[gap.kind]}: ${gap.message}`);
}

function gapCounts(gaps: Gap[]): Html {
  const errors = gaps.filter((gap) => !gap.isHint).length;
  const hints = gaps.length - errors;
  return html`${errors > 0 && status(Tone.Error, countOf(errors, 'gap'))}${
    hints > 0 && status(Tone.Hint, countOf(hints, 'hint'))
  }`;
}

function missingTone({ isPluginKnown }: Report): Tone {
  return isPluginKnown ? Tone.Error : Tone.Hint;
}

function anchorOf(id: string): string {
  return `entry-${id}`;
}

function section(id: string, title: string, content: Html): Html {
  return html`<section id="${id}" aria-labelledby="${id}-title">
    <h2 id="${id}-title">${title}</h2>
    ${content}
  </section>`;
}

function details(summary: Html, content: Html, type?: string): Html {
  return html`<details${type && html` data-type="${type}"`}><summary>${summary}</summary><div class="content">${content}</div></details>`;
}

export function renderReport(report: Report): string {
  const { inspected, functions, reference, comparison } = report;
  const own = new Set(entriesOf(inspected).map((entry) => entry.id));
  const link = (id: string, name?: string): Html => {
    const entry = report.index.byId.get(id);
    if (own.has(id)) {
      return html`<a href="#${anchorOf(id)}">${name ?? nameOf(entry!)}</a>`;
    }
    return entry
      ? html`<span>${name ?? nameOf(entry)}</span>`
      : status(missingTone(report), html`<code>${id}</code> is unknown`);
  };

  const sections = [
    { id: 'gaps', title: 'Gaps', content: gapsSection(report, link) },
    { id: 'content', title: 'Content', content: contentSection(report) },
    { id: 'relations', title: 'Relations', content: relationsSection(report, own, link) },
    { id: 'functions', title: 'Functions', content: functions && functionsSection(functions) },
    { id: 'reference', title: 'Reference', content: reference && referenceSection(reference, link) },
    { id: 'comparison', title: 'Comparison', content: comparison && comparisonSection(comparison, link) },
  ].filter((item): item is typeof item & { content: Html } => Boolean(item.content));

  // Why: the policy allows exactly these bytes, so nothing may be added inside the two tags.
  const css = reportStyles();
  const policy = `default-src 'none'; style-src ${hashOf(css)}; script-src ${hashOf(script)}; base-uri 'none'; form-action 'none'`;

  return html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta http-equiv="Content-Security-Policy" content="${policy}" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${inspected.id} ${inspected.version} – Lorewyrm package report</title>
        ${trusted(`<style>${css}</style>`)}
      </head>
      <body>
        ${icons}
        <div class="page">
          ${header(report)}
          <div class="toolbar">
            <nav aria-label="Sections">${sections.map(({ id, title }) => html`<a href="#${id}">${title}</a>`)}</nav>
            <div class="filters" role="search" hidden>
              <label for="search">Search <input id="search" type="search" autocomplete="off" /></label>
              <label for="only-gaps"><input id="only-gaps" type="checkbox" /> Only with gaps</label>
              <span id="filter-result" class="muted" role="status"></span>
            </div>
          </div>
          <main>${sections.map(({ id, title, content }) => section(id, title, content))}</main>
        </div>
        ${trusted(`<script>${script}</script>`)}
      </body>
    </html> `.markup;
}

function sourceFact({ name, kind, cover }: ContentSource): string {
  return `${textIn(name)} (${kind}${cover ? `, cover ${cover}` : ''})`;
}

function header(report: Report): Html {
  const { inspected, context, isPluginKnown, gaps, reference } = report;
  const missing = reference?.lists.flatMap((list) => list.missing).length ?? 0;
  const entries = entriesOf(inspected);
  const sources = inspected.parts.flatMap((part) => part.sources);
  const languages = new Set(inspected.parts.flatMap((part) => part.languages));
  const errors = gaps.filter((gap) => !gap.isHint).length;
  const untranslated = new Set(
    gaps.filter(({ kind }) => kind === 'missing-translation' || kind === 'untranslated').map((gap) => gap.entryId),
  ).size;
  const facts: [string, string][] = [
    ['Kind', inspected.kind === PackageKind.Plugin ? 'Rule plugin' : 'Content pack'],
    ['Id', inspected.id],
    ['Version', inspected.version],
    ['Rule system', inspected.system],
    ['Languages', [...languages].join(', ')],
    ...(sources.length > 0 ? [['Sources', sources.map(sourceFact).join(', ')] as [string, string]] : []),
    ...(inspected.parts.length > 1
      ? [
          [
            'Contains',
            inspected.parts
              .slice(1)
              .map((part) => `${part.id} ${part.version}`)
              .join(', '),
          ] as [string, string],
        ]
      : []),
    ...(context.length > 0
      ? [['Known from', context.map((item) => `${item.id} ${item.version}`).join(', ')] as [string, string]]
      : []),
  ];

  return html`<header>
    <h1>${inspected.name}</h1>
    <dl class="facts">
      ${facts.map(
        ([term, value]) =>
          html`<div>
            <dt>${term}</dt>
            <dd>${value}</dd>
          </div>`,
      )}
    </dl>
    ${holdsBookContent(report) && html`<p class="notice">${status(Tone.Hint, 'This report holds content of a book. Do not publish it.')}</p>`}
    ${!isPluginKnown && html`<p class="notice">${status(Tone.Hint, 'The rule plugin was not given with --with, so references to its entries are only hints.')}</p>`}
    <div class="tiles">
      <div class="tile"><strong>${entries.length}</strong>${entries.length === 1 ? 'entry' : 'entries'}</div>
      <div class="tile">
        <strong>${status(errors > 0 ? Tone.Error : Tone.Ok, String(errors))}</strong>${errors === 1 ? 'gap' : 'gaps'}
      </div>
      <div class="tile"><strong>${gaps.length - errors}</strong>${gaps.length - errors === 1 ? 'hint' : 'hints'}</div>
      <div class="tile">
        <strong>${untranslated}</strong>${untranslated === 1 ? 'entry' : 'entries'} without a translation
      </div>
      ${reference && html`<div class="tile"><strong>${status(missing > 0 ? Tone.Error : Tone.Ok, String(missing))}</strong>missing from the reference</div>`}
    </div>
  </header>`;
}

type Link = (id: string, name?: string) => Html;

function gapsSection({ gaps }: Report, link: Link): Html {
  if (gaps.length === 0) {
    return html`<p>${status(Tone.Ok, 'No gaps found.')}</p>`;
  }
  const groups = [...Map.groupBy(gaps, (gap) => `${gap.isHint ? 1 : 0} ${gap.kind}`)].sort(([left], [right]) =>
    left[0]!.localeCompare(right[0]!),
  );
  return html`${groups.map(([, items]) => {
    const { kind, isHint } = items[0]!;
    return details(
      html`<strong>${gapTitles[kind]}</strong
        >${status(isHint ? Tone.Hint : Tone.Error, countOf(items.length, isHint ? 'hint' : 'gap'))}`,
      html`<ul>
        ${items.map(({ entryId, message }) => html`<li>${entryId && html`${link(entryId)}: `}${message}</li>`)}
      </ul>`,
    );
  })}`;
}

function contentSection({ inspected, gaps }: Report): Html {
  const gapsById = Map.groupBy(gaps, (gap) => gap.entryId);
  const seen = new Set<string>();
  const rows = inspected.parts.flatMap((part) =>
    part.entries.map((entry) => {
      const isFirst = !seen.has(entry.id);
      seen.add(entry.id);
      return { type: entry.type, gaps: gapsById.get(entry.id) ?? [], row: { entry, part, isFirst } };
    }),
  );
  const types = [...Map.groupBy(rows, (row) => row.type)].sort(([left], [right]) => left.localeCompare(right));
  const largest = Math.max(1, ...types.map(([, items]) => items.length));
  const books = inspected.parts.flatMap((part) => part.books);

  return html`<div class="chart">
      ${types.map(
        ([type, items]) =>
          html`<div>
            <span>${type}</span>
            <svg class="bar" aria-hidden="true">
              <title>${type}: ${items.length}</title>
              <rect class="track" width="100%" height="100%" rx="4" />
              <rect
                class="value"
                width="${Math.max(0.5, (items.length / largest) * 100).toFixed(1)}%"
                height="100%"
                rx="4"
              />
            </svg>
            <span class="count">${items.length}</span>
            <span class="chart-gaps">${gapCounts(items.flatMap((item) => item.gaps))}</span>
          </div>`,
      )}
    </div>
    ${types.map(([type, items]) =>
      details(
        html`<strong>${type}</strong>${countOf(items.length, 'entry', 'entries')}
          ${gapCounts(items.flatMap((item) => item.gaps))}`,
        html`<table>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Source</th>
              <th scope="col">Languages</th>
              <th scope="col">Gaps</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((item) => entryRow(item.row, item.gaps))}
          </tbody>
        </table>`,
        type,
      ),
    )}
    ${
      books.length > 0 &&
      html`<h3>Book text</h3>
        <ul>
          ${books.map(
            (book) =>
              html`<li>
                ${book.source}: ${countOf(book.chapters.length, 'chapter')},
                ${countOf(book.chapters.flatMap((chapter) => chapter.sections).length, 'section')}
              </li>`,
          )}
        </ul>`
    }`;
}

function entryRow(
  { entry, part, isFirst }: { entry: Entry; part: InspectedPackage['parts'][number]; isFirst: boolean },
  gaps: Gap[],
): Html {
  const names = textsOf(entry.name);
  const others = Object.entries(names).filter(([language, name]) => language !== 'en' && name !== names['en']);
  const search = [entry.id, ...Object.values(names), ...(entry.sources ?? []).map(({ source }) => source)].join(' ');
  const incomplete = (language: string) =>
    !names[language] ||
    [entry.description, entry.summary].some((text) => text !== undefined && !textsOf(text)[language]);
  const isTranslationGap = ({ kind }: Gap) => kind === 'missing-translation' || kind === 'untranslated';

  return html`<tr${isFirst && html` id="${anchorOf(entry.id)}"`} data-text="${search.toLowerCase()}"${gaps.some((gap) => !gap.isHint) && trusted(' data-gaps')}>
<td>${nameOf(entry)}${others.map(([, name]) => html` <span class="muted">${name}</span>`)}<br><span class="id">${entry.id}</span></td>
<td>${
    entry.sources
      ? entry.sources.map(({ source, page }) => html`<div>${source}${page !== undefined && ` p. ${page}`}</div>`)
      : `${part.id} (${part.kind === PackageKind.Plugin ? 'plugin' : 'pack'})`
  }</td>
<td>${part.languages.map((language) =>
    incomplete(language)
      ? html`<span class="badge is-missing">${language} missing</span>`
      : html`<span class="badge">${language}</span>`,
  )}</td>
<td>${gaps.filter((gap) => !isTranslationGap(gap)).map((gap) => html`<div>${gapStatus(gap)}</div>`)}</td>
</tr>`;
}

function relationsSection(report: Report, own: Set<string>, link: Link): Html | undefined {
  const { index, relations } = report;
  const membersOf = (entry: Entry) =>
    [...(relations.members.get(entry.id) ?? [])]
      .map(([type, members]) => ({ type, members: members.filter((member) => own.has(member.id)) }))
      .filter(({ members }) => members.length > 0);
  const isParent = (entry: Entry) =>
    membersOf(entry).length > 0 || (own.has(entry.id) && relations.levels.has(entry.id));
  const isNested = (entry: Entry) => [...(relations.owners.get(entry.id) ?? [])].some((id) => index.byId.has(id));
  const roots = index.all.filter((entry) => isParent(entry) && !isNested(entry));
  if (roots.length === 0) {
    return undefined;
  }

  const tree = (entry: Entry, path: string[]): Html => {
    const levels = own.has(entry.id) ? (relations.levels.get(entry.id) ?? []) : [];
    const granted = new Set(levels.flatMap((level) => level.grants));
    const groups = membersOf(entry);
    const summary = groups.map(({ type, members }) => `${members.length} ${type}`).join(', ');
    return details(
      html`<strong>${nameOf(entry)}</strong
        ><span class="muted">${summary}${!own.has(entry.id) && ' (from another package)'}</span>`,
      html`${own.has(entry.id) && html`<p>${link(entry.id, 'Show in the list')}</p>`}
      ${levels.length > 0 && levelTable(levels, link, missingTone(report))}
      ${groups.map(({ type, members }) => {
        const parents = members.filter((member) => isParent(member) && !path.includes(member.id));
        const others = members.filter((member) => !parents.includes(member) && !granted.has(member.id));
        return html`${
          parents.length > 0 &&
          html`<h3>${type}</h3>
            ${parents.map((member) => tree(member, [...path, member.id]))}`
        }
        ${
          others.length > 0 &&
          details(
            html`<strong>${type}</strong
              >${others.length}${others.length < members.length && ' more, not granted at a level'}`,
            html`<ul class="names">
              ${others.map((member) => html`<li>${link(member.id)}</li>`)}
            </ul>`,
          )
        }`;
      })}`,
    );
  };

  const groups = [...Map.groupBy(roots, (entry) => entry.type)].sort(([left], [right]) => left.localeCompare(right));
  return html`<p class="lead">What an entry grants and offers per level, and what belongs to it.</p>
    ${groups.map(
      ([type, entries]) =>
        html`<h3>${type}</h3>
          ${entries.map((entry) => tree(entry, [entry.id]))}`,
    )}`;
}

function levelTable(levels: OwnedLevel[], link: Link, tone: Tone): Html {
  return html`<table>
    <thead>
      <tr>
        <th scope="col">Level</th>
        <th scope="col">Grants</th>
        <th scope="col">Choices</th>
      </tr>
    </thead>
    <tbody>
      ${levels.map(
        ({ at, grants, choices }) =>
          html`<tr>
            <td>${at ?? 'Always'}</td>
            <td>
              <ul class="names">
                ${[...new Set(grants)].map((id) => html`<li>${link(id)}</li>`)}
              </ul>
            </td>
            <td>${choices.map((choice) => html`<div>${choiceText(choice, tone)}</div>`)}</td>
          </tr>`,
      )}
    </tbody>
  </table>`;
}

function choiceText({ label, filter, found, options }: OwnedChoice, tone: Tone): Html {
  if (!filter) {
    return html`${label}${options > 0 && html` <span class="muted">${countOf(options, 'option')}</span>`}`;
  }
  return found.length === 0
    ? status(tone, `${label}: nothing to choose from`)
    : html`${label} <span class="muted">${countOf(found.length, 'entry', 'entries')}</span>`;
}

function functionsSection({ hasRun, operations, tabs, workflows, values, statblockFields }: PluginFunctions): Html {
  return html`<h3>Operations</h3>
    <p class="lead">Every operation with its golden cases${!hasRun && '. The cases did not run'}.</p>
    ${operations.length === 0 && html`<p>${status(Tone.Error, 'The plugin has no golden cases.')}</p>`}
    ${operations.map(({ operation, cases }) => {
      const failed = cases.filter((item) => item.passed === false).length;
      const text = failed > 0 ? `${failed} of ${cases.length} failed` : `${cases.length} passed`;
      return details(
        html`<strong>${operation}</strong
          >${hasRun ? status(failed > 0 ? Tone.Error : Tone.Ok, text) : status(Tone.Hint, `${countOf(cases.length, 'case')}, not run`)}`,
        html`<ul>
          ${cases.map(
            ({ name, passed, problem }) =>
              html`<li>
                ${passed ? status(Tone.Ok, `${name}: passed`) : status(passed === false ? Tone.Error : Tone.Hint, `${name}: ${problem ?? 'failed'}`)}
              </li>`,
          )}
        </ul>`,
      );
    })}
    ${
      workflows.length > 0 &&
      html`<h3>Workflows</h3>
        ${workflows.map(({ label, kind, steps }) =>
          details(
            html`<strong>${label}</strong><span class="muted">${kind}, ${countOf(steps.length, 'step')}</span>`,
            html`<ol>
              ${steps.map((step) => html`<li>${step.label} <span class="muted">${step.kind}</span></li>`)}
            </ol>`,
          ),
        )}`
    }
    ${
      tabs.length > 0 &&
      html`<h3>Character sheet</h3>
        ${tabs.map(({ label, sections }) =>
          details(
            html`<strong>${label}</strong><span class="muted">${countOf(sections.length, 'section')}</span>`,
            html`<ul>
              ${sections.map(
                (item) =>
                  html`<li>
                    ${item.label}${item.headerPlace && html` <span class="muted">(header: ${item.headerPlace})</span>`}:
                    <span class="muted">${item.fields.join(', ')}</span>
                  </li>`,
              )}
            </ul>`,
          ),
        )}`
    }
    ${
      values.length > 0 &&
      html`<h3>Values</h3>
        ${details(
          html`<strong>Values</strong>${values.length}`,
          html`<table>
            <thead>
              <tr>
                <th scope="col">Key</th>
                <th scope="col">Label</th>
                <th scope="col">Range</th>
                <th scope="col">Start</th>
              </tr>
            </thead>
            <tbody>
              ${values.map(
                ({ key, label, range, initial }) =>
                  html`<tr>
                    <td><code>${key}</code></td>
                    <td>${label}</td>
                    <td>${range}</td>
                    <td>${initial}</td>
                  </tr>`,
              )}
            </tbody>
          </table>`,
        )}`
    }
    ${
      statblockFields.length > 0 &&
      html`<h3>Stat block</h3>
        ${details(
          html`<strong>Fields</strong>${statblockFields.length}`,
          html`<ul>
            ${statblockFields.map(({ label, widget }) => html`<li>${label} <span class="muted">${widget}</span></li>`)}
          </ul>`,
        )}`
    }`;
}

function referenceSection({ file, source, isLimitedToSource, lists }: ReferenceComparison, link: Link): Html {
  return html`<p class="lead">
      Compared with <code>${file}</code>${source && html`, source <code>${source}</code>`}.
      ${isLimitedToSource ? 'Only entries of this source count.' : 'Every entry of the package counts.'}
    </p>
    ${lists.map((list) => details(referenceSummary(list), referenceDetails(list, link)))}`;
}

function referenceSummary({
  key,
  type,
  expected,
  found,
  missing,
  otherLevel,
  choices,
  additional,
}: ReferenceList): Html {
  const isComplete = missing.length === 0 && otherLevel.length === 0 && choices.length === 0;
  return html`<strong>${key}</strong>${found} of ${expected} found
    ${isComplete && status(Tone.Ok, 'complete')}${
      missing.length > 0 &&
      status(Tone.Error, type ? `${missing.length} missing` : `${missing.length} missing, no such type`)
    }${otherLevel.length > 0 && status(Tone.Error, `${otherLevel.length} at another level`)}${
      choices.length > 0 && status(Tone.Hint, `${choices.length} as a choice, to check`)
    }${additional.length > 0 && html`<span class="muted">${additional.length} additional</span>`}`;
}

function referenceDetails({ missing, otherLevel, choices, split, additional }: ReferenceList, link: Link): Html {
  const list = (title: string, items: Html[], explanation?: string) =>
    items.length > 0 &&
    html`<h3>${title} (${items.length})</h3>
      ${explanation && html`<p class="lead">${explanation}</p>`}
      <ul>
        ${items.map((item) => html`<li>${item}</li>`)}
      </ul>`;
  const parts = [
    list(
      'Missing',
      missing.map((name) => html`${name}`),
    ),
    list(
      'At another level',
      otherLevel.map(({ name, levels }) => html`${name}, found at level ${levels.join(', ')}`),
    ),
    list(
      'A choice at this level instead of an entry',
      choices.map((name) => html`${name}`),
      'The owner has a choice at this level, but no entry of this name was found. Check whether the name stands for the choice or is missing.',
    ),
    list(
      'Split into several entries',
      split.map(({ name, entries }) => html`${name}: ${entries.join(', ')}`),
    ),
    list(
      'Additional, not in the reference',
      additional.map(({ id, name }) => link(id, name)),
    ),
  ];
  return parts.some(Boolean) ? html`${parts}` : html`<p>Every name of the reference has an entry.</p>`;
}

function comparisonSection(comparison: PackageComparison, link: Link): Html {
  const { base, isSamePackage, added, removed, changed, unchanged, notes } = comparison;
  const list = <T extends ListedItem>(title: string, items: T[], item: (value: T) => Html) =>
    details(
      html`<strong>${title}</strong>${items.length}`,
      items.length === 0
        ? html`<p>None.</p>`
        : html`${[...Map.groupBy(items, ({ type }) => type)].map(
            ([type, group]) =>
              html`<h3>${type} (${group.length})</h3>
                <ul>
                  ${group.map((value) => html`<li>${item(value)}</li>`)}
                </ul>`,
          )}`,
    );
  const current = ({ id, name, type }: ListedItem) =>
    type === 'book section' || type === 'plugin part' ? html`${name}` : link(id, name);

  return html`<p class="lead">Compared with ${base.label}. ${unchanged} unchanged.</p>
    ${!isSamePackage && html`<p class="notice">${status(Tone.Hint, `The other package is ${base.id}, not the same package.`)}</p>`}
    ${notes.map((note) => html`<p class="lead">${note}</p>`)} ${list('New', added, current)}
    ${list('Removed', removed, ({ id, name }) => html`${name} <code>${id}</code>`)}
    ${list('Changed', changed, (item: ChangedItem) => html`${current(item)} <span class="muted">${item.fields.join(', ')}</span>`)}`;
}
