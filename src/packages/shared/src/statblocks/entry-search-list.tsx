import { useLingui } from '@lingui/react/macro';
import { RotateCw } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { CommandItem, CommandList, Spinner } from '@lorewyrm/design-system';

import { useLoadWhenVisible } from '../lists/use-load-when-visible';
import { NextPageRow } from './entry-search-list.styled';
import { type NextPage, NextPageState } from './use-entry-search';

// Loads before the end is reached, so that the arrow keys do not run into it.
const loadAhead = '0px 0px 240px 0px';

type EntrySearchListProps = {
  label: string;
  next: NextPage | null;
  onHighlightLast: () => void;
  children: ReactNode;
};

export function EntrySearchList({ label, next, onHighlightLast, children }: EntrySearchListProps) {
  const { t } = useLingui();
  const [list, setList] = useState<HTMLElement | null>(null);
  const [end, setEnd] = useState<HTMLElement | null>(null);
  useLoadWhenVisible(end, next?.cursor ?? '', () => next?.load(), list ? { root: list, margin: loadAhead } : undefined);

  const isRetrying = next?.state === NextPageState.Retrying;
  const hasFailed = next?.state === NextPageState.Failed;
  const retry = () => {
    // Why: cmdk jumps to the first row when the highlighted one goes away.
    onHighlightLast();
    next?.load();
  };

  return (
    <CommandList ref={setList} label={label} aria-busy={isRetrying || next?.state === NextPageState.Loading}>
      {children}
      {(hasFailed || isRetrying) && (
        <CommandItem value="next-page" icon={isRetrying ? <Spinner /> : <RotateCw aria-hidden />} onSelect={retry}>
          {t`More entries could not be loaded. Try again`}
        </CommandItem>
      )}
      {next && !hasFailed && !isRetrying && (
        <NextPageRow ref={setEnd} aria-hidden>
          <Spinner />
        </NextPageRow>
      )}
    </CommandList>
  );
}
