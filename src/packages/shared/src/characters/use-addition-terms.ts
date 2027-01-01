import { useEffect, useMemo, useState } from 'react';

import {
  type AdditionEntryTerms,
  type AdditionKind,
  type AdditionTerms,
  additionTermsErrors,
  type CharacterDraft,
} from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { OfferStatus } from '../rule-engine/rule-entries/use-offered-entries';

const batchSize = 100;

export type AskTerms = (kind: AdditionKind, entries: readonly string[]) => Promise<AdditionTerms>;

function useAskTerms(pluginId: string, character: CharacterDraft | null): AskTerms | null {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;

  return useMemo(
    () =>
      character &&
      (async (kind, asked) => {
        const answer = await host.additionTerms(
          pluginId,
          { character, kind: kind.id, entries: [...asked] },
          { locale, entries },
        );
        // Why: a plugin is a script, so its answer can break the contract.
        if (additionTermsErrors(kind, asked, answer).length > 0) {
          throw new Error(`the terms of the addition kind '${kind.id}' break the contract`);
        }
        return answer;
      }),
    [character, entries, host, locale, pluginId],
  );
}

// A kind with terms counts only once the plugin offers it to this character
export function useOfferedKinds(
  pluginId: string,
  character: CharacterDraft | null,
  kinds: readonly AdditionKind[],
): AdditionKind[] {
  const ask = useAskTerms(pluginId, character);
  const [offered, setOffered] = useState<{ ask: AskTerms; kinds: ReadonlySet<string> } | null>(null);

  useEffect(() => {
    if (!ask) {
      return;
    }
    let active = true;
    const asked = kinds.filter(({ terms }) => terms);
    void Promise.all(
      asked.map((kind) =>
        ask(kind, []).then(
          ({ offered: isOffered }) => isOffered,
          () => false,
        ),
      ),
    ).then((answers) => {
      if (active) {
        setOffered({ ask, kinds: new Set(asked.filter((_, index) => answers[index]).map(({ id }) => id)) });
      }
    });
    return () => {
      active = false;
    };
  }, [ask, kinds]);

  const current = offered?.ask === ask ? offered.kinds : null;
  return kinds.filter(({ id, terms }) => !terms || (current?.has(id) ?? false));
}

export type EntryTerms = {
  status: OfferStatus;
  // Only for a kind with terms; an asked entry that is missing is not offered
  terms: Readonly<Record<string, AdditionEntryTerms>> | null;
  retry: () => void;
};

type Answer = { ask: AskTerms; key: string; terms: Record<string, AdditionEntryTerms> | null };

export function useEntryTerms(
  pluginId: string,
  character: CharacterDraft | null,
  kind: AdditionKind,
  entryIds: readonly string[] | null,
): EntryTerms {
  const ask = useAskTerms(pluginId, character);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = entryIds && JSON.stringify(entryIds);

  useEffect(() => {
    if (!kind.terms || !ask || key === null) {
      return;
    }
    let active = true;
    const ids = JSON.parse(key) as string[];
    const batches = Array.from({ length: Math.ceil(ids.length / batchSize) }, (_, index) =>
      ids.slice(index * batchSize, (index + 1) * batchSize),
    );
    Promise.all(batches.map((batch) => ask(kind, batch))).then(
      (answers) =>
        active &&
        setAnswer({
          ask,
          key,
          terms: Object.assign({}, ...answers.map(({ offered, entries }) => (offered ? entries : {}))) as Record<
            string,
            AdditionEntryTerms
          >,
        }),
      () => active && setAnswer({ ask, key, terms: null }),
    );
    return () => {
      active = false;
    };
  }, [ask, attempt, key, kind]);

  const retry = () => {
    setAnswer(null);
    setAttempt((former) => former + 1);
  };

  if (!kind.terms) {
    return { status: OfferStatus.Ready, terms: null, retry };
  }
  const current = answer?.ask === ask && answer.key === key ? answer : null;
  if (!current) {
    return { status: OfferStatus.Loading, terms: null, retry };
  }
  return current.terms
    ? { status: OfferStatus.Ready, terms: current.terms, retry }
    : { status: OfferStatus.Failed, terms: null, retry };
}
