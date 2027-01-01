import { useCallback, useEffect, useMemo, useState } from 'react';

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

export type OfferedKinds = {
  kinds: AdditionKind[];
  // Kinds with terms whose plugin call failed
  failed: AdditionKind[];
  retry: () => void;
};

type Offers = { offered: ReadonlySet<string>; failed: ReadonlySet<string> };

// A kind with terms counts only once the plugin offers it to this character
export function useOfferedKinds(
  pluginId: string,
  character: CharacterDraft | null,
  kinds: readonly AdditionKind[],
): OfferedKinds {
  const ask = useAskTerms(pluginId, character);
  // Why: the last answer stays while the plugin is asked again, so an open dialog keeps its kind.
  const [offers, setOffers] = useState<Offers | null>(null);
  const [attempt, setAttempt] = useState(0);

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
          () => null,
        ),
      ),
    ).then((answers) => {
      if (active) {
        const idsAnswering = (answer: boolean | null) =>
          new Set(asked.filter((_, index) => answers[index] === answer).map(({ id }) => id));
        setOffers({ offered: idsAnswering(true), failed: idsAnswering(null) });
      }
    });
    return () => {
      active = false;
    };
  }, [ask, attempt, kinds]);

  const retry = useCallback(() => setAttempt((former) => former + 1), []);
  return {
    kinds: kinds.filter(({ id, terms }) => !terms || (offers?.offered.has(id) ?? false)),
    failed: kinds.filter(({ id, terms }) => terms && (offers?.failed.has(id) ?? false)),
    retry,
  };
}

export type EntryTerms = {
  status: OfferStatus;
  // Only for a kind with terms; an asked entry that is missing is not offered
  terms: Readonly<Record<string, AdditionEntryTerms>> | null;
  retry: () => void;
};

type Answer = { kind: string; key: string; terms: Record<string, AdditionEntryTerms> | null };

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
          kind: kind.id,
          key,
          terms: Object.assign({}, ...answers.map(({ offered, entries }) => (offered ? entries : {}))) as Record<
            string,
            AdditionEntryTerms
          >,
        }),
      () => active && setAnswer({ kind: kind.id, key, terms: null }),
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
  // Why: the terms of the last answer stay while the plugin is asked again for a changed character.
  const current = answer?.kind === kind.id && answer.key === key ? answer : null;
  if (!current) {
    return { status: OfferStatus.Loading, terms: null, retry };
  }
  return current.terms
    ? { status: OfferStatus.Ready, terms: current.terms, retry }
    : { status: OfferStatus.Failed, terms: null, retry };
}
