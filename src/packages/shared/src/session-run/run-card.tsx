import { PanelRightOpen } from 'lucide-react';
import type { ReactNode } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { useEntryPeek } from '../links/entry-peek-context';
import type { EntryRef } from '../links/entry-ref';
import { useOpenEntry } from '../links/open-entry-context';
import { isPlainClick } from '../routing/is-plain-click';
import { RunCardDetail, RunCardHeader, RunCardLink, RunCardRoot, RunCardTitle } from './run-card.styled';

type RunCardProps = {
  reference: EntryRef;
  path: string;
  name: string;
  detail?: string | null;
  avatar: ReactNode;
  children?: ReactNode;
};

export function RunCard({ reference, path, name, detail, avatar, children }: RunCardProps) {
  const peek = useEntryPeek();
  const open = useOpenEntry();
  const isOpen = open?.kind === reference.kind && open.id === reference.id;

  return (
    <RunCardRoot aria-label={name}>
      <RunCardHeader>
        {avatar}
        <RunCardTitle>
          <Heading level={3} size={HeadingSize.Small}>
            <RunCardLink
              to={path}
              aria-current={isOpen ? 'true' : undefined}
              onClick={(event) => {
                if (peek && isPlainClick(event)) {
                  event.preventDefault();
                  peek.open(reference);
                }
              }}
            >
              {name}
            </RunCardLink>
          </Heading>
          {detail && <RunCardDetail>{detail}</RunCardDetail>}
        </RunCardTitle>
        {isOpen && <PanelRightOpen aria-hidden />}
      </RunCardHeader>
      {children}
    </RunCardRoot>
  );
}
