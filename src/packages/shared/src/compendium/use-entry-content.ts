import type { EntryView } from '@lorewyrm/plugin-api';

import { useMeasures } from '../measures/use-measures';
import type { EntryBadge } from './entry-badge';
import { EntryContentKind } from './entry-content-kind';
import type { EntryFact } from './entry-fact';
import type { EntryScore } from './entry-score';
import { isJsonObject, parseJson } from './parse-json';
import { splitDescription } from './split-description';
import { useEntryView } from './use-entry-view';

export type EntryContentSource = {
  readonly type: string;
  readonly language?: string;
  readonly description: string | null | undefined;
  readonly data: string | null | undefined;
  readonly view: string | null | undefined;
  readonly facets: readonly { readonly key?: string; readonly label: string; readonly values: readonly string[] }[];
  readonly relations?: readonly { readonly facet: string | null | undefined; readonly label: string }[];
};

type EntryText = { subtitle: string | null; facts: EntryFact[]; body: string };

export type CardContent = EntryText & { kind: 'card'; badges: EntryBadge[] };
export type StatblockContent = EntryText & { kind: 'statblock'; badges: EntryBadge[]; abilities: EntryScore[] };
export type EntryContent = CardContent | StatblockContent | (EntryText & { kind: 'other' });

export function facetsBesideRelations<Facet extends { readonly key?: string }>(
  facets: readonly Facet[],
  relations: EntryContentSource['relations'] = [],
): Facet[] {
  return facets.filter(({ key }) => key === undefined || !relations.some(({ facet }) => facet === key));
}

export function factsBesideRelations<Fact extends { readonly label: string }>(
  facts: readonly Fact[],
  relations: EntryContentSource['relations'] = [],
): Fact[] {
  return facts.filter((fact) => !relations.some(({ facet, label }) => facet && label === fact.label));
}

function facetFacts({ facets, relations }: EntryContentSource): EntryFact[] {
  return facetsBesideRelations(facets, relations).map(({ label, values }) => ({ label, value: values.join(', ') }));
}

function parseView(json: string | null | undefined): EntryView | null {
  const view = parseJson(json);
  return isJsonObject(view) ? view : null;
}

export function useEntryContent() {
  const measures = useMeasures();
  const viewOf = useEntryView();

  const contentOf = (entry: EntryContentSource): EntryContent => {
    const description = entry.description ?? '';
    const values = viewOf(entry.type, parseView(entry.view), parseJson(entry.data));

    if (!values) {
      return { kind: EntryContentKind.Other, subtitle: null, facts: facetFacts(entry), body: description };
    }
    const { subtitle, facts, body } = splitDescription(description, { dropTables: values.scores.length > 0 });
    const ownFacts = values.facts
      .filter(({ isListOnly }) => !isListOnly)
      .map(({ label, value, isVerbatim, isTermList }) => ({ label, value, isVerbatim, isTermList }));
    const shared = {
      subtitle: subtitle ?? values.subtitle,
      body,
      badges: values.badges.filter(({ isListOnly }) => !isListOnly).map(({ id, label }) => ({ id, label })),
    };

    if (values.isStatblock) {
      return {
        ...shared,
        kind: EntryContentKind.Statblock,
        facts: facts.length > 0 ? facts : ownFacts,
        abilities: values.scores,
      };
    }
    return {
      ...shared,
      kind: EntryContentKind.Card,
      facts: facts.length > 0 ? facts : [...facetFacts(entry), ...ownFacts],
    };
  };

  return (entry: EntryContentSource): EntryContent => {
    const content = contentOf(entry);
    const text = (value: string) => measures.text(value, entry.language);
    return {
      ...content,
      subtitle: content.subtitle && text(content.subtitle),
      facts: factsBesideRelations(content.facts, entry.relations).map(({ label, value, isVerbatim, isTermList }) => ({
        label,
        value: isVerbatim ? value : text(value),
        isTermList,
      })),
      body: text(content.body),
    };
  };
}
