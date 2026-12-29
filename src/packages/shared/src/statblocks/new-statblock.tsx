import { useLingui } from '@lingui/react/macro';
import { Copy, FilePlus2, Link2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import { ChoiceCard, ChoiceCardGroup, Heading } from '@lorewyrm/design-system';
import type { Statblock } from '@lorewyrm/plugin-api';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { useOpenCreatedEntry } from '../new-entry/new-entry-form';
import { NewEntryRoot } from '../new-entry/new-entry-form.styled';
import { useFreshQuery } from '../relay/use-fresh-query';
import { campaignStatblocksPath } from '../routing/app-path';
import { listSearchSchema, urlSearchOf, useUrlState } from '../routing/url-state';
import type { newStatblockQuery } from './__generated__/newStatblockQuery.graphql';
import { parseStatblockData, type StatblockDraft } from './statblock-data';
import { type StatblockBase, StatblockForm, type StatblockValues } from './statblock-form';
import { StatblockPicker } from './statblock-picker';
import { type StatblockSource, StatblockSourceKind } from './statblock-source';
import { useCreateStatblockMutation } from './use-create-statblock-mutation';
import type { EntrySearchScope } from './use-entry-search';

const StatblockStart = {
  Empty: 'empty' as StatblockStart,
  Copy: 'copy' as StatblockStart,
  Unique: 'unique' as StatblockStart,
};
type StatblockStart = 'empty' | 'copy' | 'unique';

type NewStatblockDraft = {
  start: StatblockStart;
  source: StatblockSource | null;
  // The values the source or the rule system brought, to tell own input from them
  loaded: StatblockDraft;
  suggestedName: string;
  values: StatblockValues;
};

const query = graphql`
  query newStatblockQuery($campaignId: ID!, $entryId: String, $statblockId: ID, $locale: String!) {
    statblockTemplate(campaignId: $campaignId, entryId: $entryId, statblockId: $statblockId, locale: $locale) {
      name
      data
    }
  }
`;

function baseOf({ kind, id }: StatblockSource): StatblockBase {
  return {
    entryId: kind === StatblockSourceKind.Entry ? id : null,
    statblockId: kind === StatblockSourceKind.Statblock ? id : null,
  };
}

export type NewStatblockProps = {
  scope: EntrySearchScope;
  bases: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  definition: Statblock;
  pluginId: string;
  onChanged: () => void;
};

export function NewStatblock({ scope, bases, definition, pluginId, onChanged }: NewStatblockProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { campaignId } = scope;
  const environment = useRelayEnvironment();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const openCreated = useOpenCreatedEntry();
  const [listSearch] = useUrlState(listSearchSchema);
  const { execute, isProcessing } = useCreateStatblockMutation();
  const { statblockTemplate } = useFreshQuery<newStatblockQuery>(query, { campaignId, locale });
  const [initial] = useState((): NewStatblockDraft => {
    const loaded = { own: parseStatblockData(statblockTemplate.data), base: null };

    return {
      start: StatblockStart.Empty,
      source: null,
      loaded,
      suggestedName: '',
      values: { name: '', notes: '', draft: loaded, base: null },
    };
  });
  const [draft, setDraft] = useState(initial);
  const [isLoading, setIsLoading] = useState(false);
  const latestRequest = useRef(0);
  const latestDraft = useRef(draft);
  const { start, source, values } = draft;
  const isCopy = start === StatblockStart.Copy;
  const heading = t`New stat block`;

  useAnnounceUnsavedInput(JSON.stringify(draft) !== JSON.stringify(initial));

  useEffect(() => {
    latestDraft.current = draft;
  }, [draft]);

  const startWith = (next: Pick<NewStatblockDraft, 'start' | 'source' | 'loaded' | 'suggestedName'>) => {
    const before = latestDraft.current;
    const { name } = before.values;
    const isNamed = name.trim() !== '' && name !== before.suggestedName;
    const isLinked = next.start === StatblockStart.Unique && next.source !== null;

    setDraft({
      ...next,
      values: {
        ...before.values,
        name: isNamed ? name : next.suggestedName,
        draft: next.loaded,
        base: isLinked ? baseOf(next.source!) : null,
      },
    });
    if (JSON.stringify(before.values.draft) !== JSON.stringify(before.loaded)) {
      showUndo({
        title: t`Replaced the values`,
        onUndo: () =>
          setDraft(({ values: { name: laterName, notes } }) => ({
            ...before,
            values: { ...before.values, name: laterName, notes },
          })),
      });
    }
  };

  const changeStart = (next: StatblockStart) => {
    latestRequest.current += 1;
    setIsLoading(false);
    if (source) {
      startWith({ ...initial, start: next });
    } else {
      setDraft((current) => ({ ...current, start: next }));
    }
  };

  const changeSource = async (next: StatblockSource) => {
    const request = ++latestRequest.current;
    setIsLoading(true);

    try {
      const response = await fetchQuery<newStatblockQuery>(environment, query, {
        campaignId,
        locale,
        ...baseOf(next),
      }).toPromise();
      if (request !== latestRequest.current) {
        return;
      }
      const template = parseStatblockData(response!.statblockTemplate.data);

      startWith({
        start,
        source: next,
        loaded: isCopy ? { own: template, base: null } : { own: {}, base: template },
        suggestedName: isCopy ? next.name : '',
      });
    } catch (error) {
      showError(error);
    } finally {
      if (request === latestRequest.current) {
        setIsLoading(false);
      }
    }
  };

  const create = async () => {
    const response = await execute({
      campaignId,
      name: values.name,
      data: JSON.stringify(values.draft.own),
      notes: values.notes || null,
      baseEntryId: values.base?.entryId ?? null,
      baseStatblockId: values.base?.statblockId ?? null,
      copiedFromEntryId: isCopy ? (source?.id ?? null) : null,
    });
    onChanged();
    openCreated(campaignStatblocksPath(campaignId, response.createStatblock.statblock!.id));
  };

  return (
    <NewEntryRoot>
      <Heading level={2}>{heading}</Heading>
      <StatblockForm
        label={heading}
        submitLabel={t`Create`}
        values={values}
        change={(update) => setDraft((current) => ({ ...current, values: update(current.values) }))}
        definition={definition}
        pluginId={pluginId}
        isReady={!isLoading && (start === StatblockStart.Empty || source !== null)}
        isProcessing={isProcessing}
        onSubmit={create}
        onCancel={() =>
          void navigate(campaignStatblocksPath(campaignId, undefined, urlSearchOf(listSearchSchema, listSearch)))
        }
        start={
          <>
            <ChoiceCardGroup
              aria-label={t`Start with`}
              value={start}
              onValueChange={(next) => changeStart(next as StatblockStart)}
            >
              <ChoiceCard
                value={StatblockStart.Empty}
                icon={<FilePlus2 />}
                title={t`Empty`}
                description={t`Fill in every value yourself.`}
              />
              <ChoiceCard
                value={StatblockStart.Copy}
                icon={<Copy />}
                title={t`Copy of a monster`}
                description={t`Take over everything, then change it freely.`}
              />
              <ChoiceCard
                value={StatblockStart.Unique}
                icon={<Link2 />}
                title={t`Unique opponent`}
                description={t`Follows its base and stores only what differs.`}
              />
            </ChoiceCardGroup>
            {start !== StatblockStart.Empty && (
              <StatblockPicker
                key={start}
                {...scope}
                label={isCopy ? t`Search a monster` : t`Search the base`}
                statblocks={isCopy ? [] : bases}
                value={source}
                onChange={(next) => void changeSource(next)}
              />
            )}
          </>
        }
      />
    </NewEntryRoot>
  );
}
