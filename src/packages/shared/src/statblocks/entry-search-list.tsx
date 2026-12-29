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
  children: ReactNode;
};

export function EntrySearchList({ label, next, children }: EntrySearchListProps) {
  const { t } = useLingui();
  const [list, setList] = useState<HTMLElement | null>(null);
  const [end, setEnd] = useState<HTMLElement | null>(null);
  useLoadWhenVisible(end, next?.cursor ?? '', () => next?.load(), list ? { root: list, margin: loadAhead } : undefined);

  return (
    <CommandList ref={setList} label={label} aria-busy={next?.state === NextPageState.Loading}>
      {children}
      {next?.state === NextPageState.Failed && (
        <CommandItem value="next-page" icon={<RotateCw aria-hidden />} onSelect={next.load}>
          {t`More entries could not be loaded. Try again`}
        </CommandItem>
      )}
      {next && next.state !== NextPageState.Failed && (
        <NextPageRow ref={setEnd} aria-hidden>
          <Spinner />
        </NextPageRow>
      )}
    </CommandList>
  );
}
