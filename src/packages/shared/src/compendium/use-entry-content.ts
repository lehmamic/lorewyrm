import type { EntryView } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { useMeasures } from '../measures/use-measures';
import type { EntryBadge } from './entry-badge';
import { EntryContentKind } from './entry-content-kind';
import type { EntryFact } from './entry-fact';
import type { EntryScore } from './entry-score';
import { isJsonObject, parseJson } from './parse-json';
import { splitDescription } from './split-description';
import { useEntryView } from './use-entry-view';
import { useMarkTermLists } from './use-term-lists';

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

// Facts that stood in the running text keep the links to every name in them.
export type CardContent = EntryText & { kind: 'card'; badges: EntryBadge[]; isLinked?: boolean };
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

export function parseView(json: string | null | undefined): EntryView | null {
  const view = parseJson(json);
  return isJsonObject(view) ? view : null;
}

export function useEntryContent() {
  const measures = useMeasures();
  const { locale } = useLocale();
  const viewOf = useEntryView();
  const markTermLists = useMarkTermLists();

  const contentOf = (entry: EntryContentSource): EntryContent => {
    const description = entry.description ?? '';
    const view = parseView(entry.view);
    const values = viewOf(entry.type, view, parseJson(entry.data));
    // Facets and the values of a view come in the language of the reader.
    const inReaderLanguage = (fact: EntryFact) => (fact.isTermList ? { ...fact, language: locale } : fact);
    const facets = markTermLists(entry.type, view, facetFacts(entry)).map(inReaderLanguage);

    if (!values) {
      const text = splitDescription(description, { dropTables: false });
      const named = markTermLists(entry.type, view, text.facts);
      if (!named.some(({ isTermList }) => isTermList)) {
        return { kind: EntryContentKind.Other, subtitle: null, facts: facets, body: description };
      }
      const others = facets.filter(({ label }) => named.every((fact) => fact.label !== label));
      return { ...text, kind: EntryContentKind.Card, facts: [...others, ...named], badges: [], isLinked: true };
    }
    const { subtitle, facts: head, body } = splitDescription(description, { dropTables: values.scores.length > 0 });
    const facts = markTermLists(entry.type, view, head);
    const ownFacts = values.facts
      .filter(({ isListOnly }) => !isListOnly)
      .map(({ label, value, isVerbatim, isTermList }) => inReaderLanguage({ label, value, isVerbatim, isTermList }));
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
      facts: facts.length > 0 ? facts : [...facets, ...ownFacts],
    };
  };

  return (entry: EntryContentSource): EntryContent => {
    const content = contentOf(entry);
    const text = (value: string) => measures.text(value, entry.language);
    return {
      ...content,
      subtitle: content.subtitle && text(content.subtitle),
      facts: factsBesideRelations(content.facts, entry.relations).map(({ isVerbatim, ...fact }) => ({
        ...fact,
        value: isVerbatim ? fact.value : text(fact.value),
      })),
      body: text(content.body),
    };
  };
}
