import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { EntryName } from '../links/entry-name';
import { PluginText } from '../links/plugin-text';
import type { ChosenEntry } from './chosen-lists';
import { PickBlock, PickDetail, PickHead, PickItem, PickList, PickName, PickText } from './feature-row.styled';
import { SummarizedText } from './summarized-text';

export type ShownOption = { id: string; label: string; summary: string | null; description: string | null };

export type ShownPickedEntry = ChosenEntry & { name: string; marks?: ReactNode; description: string | null };

type ChosenPicksProps = {
  name?: string;
  action?: ReactNode;
  hidesPicks?: boolean;
  emptyMark?: ReactNode;
  selfId?: string;
  options: readonly ShownOption[];
  entries: readonly ShownPickedEntry[];
};

export function ChosenPicks({
  name,
  action,
  hidesPicks = false,
  emptyMark,
  selfId,
  options,
  entries,
}: ChosenPicksProps) {
  const { t } = useLingui();
  const isEmpty = options.length === 0 && entries.length === 0;

  return (
    <PickBlock>
      {name && (
        <PickHead>
          <PickName>{name}</PickName>
          {action}
        </PickHead>
      )}
      {!hidesPicks && isEmpty && (emptyMark || <PickText>{t`Nothing chosen`}</PickText>)}
      {!hidesPicks && !isEmpty && (
        <PickList aria-label={name}>
          {options.map(({ id, label, summary, description }, index) => (
            <PickItem key={`${index} ${id}`}>
              <span>{label}</span>
              {summary ? (
                <PickDetail>
                  <SummarizedText
                    self={selfId}
                    summary={summary}
                    text={description && <PluginText self={selfId}>{description}</PluginText>}
                  />
                </PickDetail>
              ) : (
                description && (
                  <PickText>
                    <PluginText self={selfId}>{description}</PluginText>
                  </PickText>
                )
              )}
            </PickItem>
          ))}
          {entries.map(({ id, key, name: entryName, marks, description }, index) => (
            <PickItem key={`${key} ${index} ${id}`}>
              <EntryName entryId={id}>{entryName}</EntryName>
              {marks}
              {description && (
                <PickText>
                  <PluginText self={id}>{description}</PluginText>
                </PickText>
              )}
            </PickItem>
          ))}
        </PickList>
      )}
    </PickBlock>
  );
}
