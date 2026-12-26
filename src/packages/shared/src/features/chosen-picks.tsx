import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { EntryName } from '../links/entry-name';
import { PluginText } from '../links/plugin-text';
import { PickBlock, PickHead, PickItem, PickList, PickName, PickText } from './feature-row.styled';

export type ShownOption = { id: string; label: string; description: string | null };

export type ShownPickedEntry = { id: string; name: string; marks?: ReactNode };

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
          {options.map(({ id, label, description }) => (
            <PickItem key={id}>
              <span>{label}</span>
              {description && (
                <PickText>
                  <PluginText self={selfId}>{description}</PluginText>
                </PickText>
              )}
            </PickItem>
          ))}
          {entries.map(({ id, name: entryName, marks }) => (
            <PickItem key={id}>
              <EntryName entryId={id}>{entryName}</EntryName>
              {marks}
            </PickItem>
          ))}
        </PickList>
      )}
    </PickBlock>
  );
}
