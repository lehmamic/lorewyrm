import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useState } from 'react';

import { Input } from '@lorewyrm/design-system';

import { ChoiceHint } from './choices/choice-field.styled';

const searchableFrom = 13;

type SearchableListProps<TItem> = {
  items: TItem[];
  label: string;
  children: (items: TItem[]) => ReactNode;
};

export function SearchableList<TItem extends { label: string }>({
  items,
  label,
  children,
}: SearchableListProps<TItem>) {
  const { t } = useLingui();
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();
  const found = items.filter((item) => item.label.toLowerCase().includes(term));

  if (items.length < searchableFrom) {
    return children(items);
  }
  return (
    <>
      <Input
        type="search"
        aria-label={t`Search in ${label}`}
        placeholder={t`Search`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {found.length > 0 ? children(found) : <ChoiceHint role="status">{t`Nothing found`}</ChoiceHint>}
    </>
  );
}
