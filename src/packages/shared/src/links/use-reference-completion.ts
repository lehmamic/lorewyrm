import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { type MarkdownReference, markdownReferenceCompletion } from '@lorewyrm/design-system';

import { canLink } from './can-link';
import { entryRefMarkdown } from './entry-ref';
import { useLinkIndex } from './link-index-context';
import { useLinkRules } from './link-scope';
import type { LinkTarget } from './link-target';
import { useTargetKindLabel } from './use-target-kind-label';

const maximumOptions = 30;

export function searchTargets(targets: readonly LinkTarget[], query: string): LinkTarget[] {
  const wanted = query.trim().toLocaleLowerCase();
  const starting: LinkTarget[] = [];
  const containing: LinkTarget[] = [];

  for (const target of targets) {
    const otherNames = target.texts?.flatMap(({ name, aliases = [] }) => [name ?? [], aliases].flat()) ?? [];
    const names = [target.name, ...target.aliases, ...otherNames].map((name) => name.toLocaleLowerCase());

    if (names.some((name) => name.startsWith(wanted))) {
      starting.push(target);
    } else if (names.some((name) => name.includes(wanted))) {
      containing.push(target);
    }
  }
  return [...starting, ...containing].slice(0, maximumOptions);
}

export function useReferenceCompletion() {
  const { t } = useLingui();
  const index = useLinkIndex();
  const rules = useLinkRules();
  const kindLabel = useTargetKindLabel();

  return useMemo(() => {
    const targets = index?.targets.filter((target) => canLink(target, rules)) ?? [];
    const toReference = (target: LinkTarget): MarkdownReference => ({
      label: target.name,
      detail: kindLabel(target),
      insert: entryRefMarkdown(target.name, target),
    });

    return markdownReferenceCompletion({
      listLabel: t`Entries`,
      search: (query) => searchTargets(targets, query).map(toReference),
    });
  }, [index, kindLabel, rules, t]);
}
