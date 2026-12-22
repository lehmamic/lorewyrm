import { useLingui } from '@lingui/react/macro';
import { SearchX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Button, ControlSize, EmptyState, SheetBody, SheetHeader, SheetTitle, Spinner } from '@dm-tool/design-system';

import { isPlainClick } from '../routing/is-plain-click';
import { useEntryPeek } from './entry-peek-context';

export function PeekFrame({ title, path, children }: { title: ReactNode; path: string | null; children: ReactNode }) {
  const { t } = useLingui();
  const peek = useEntryPeek();

  return (
    <>
      <SheetHeader
        closeLabel={t`Close`}
        actions={
          path && (
            <Button asChild size={ControlSize.Small}>
              <Link to={path} onClick={(event) => isPlainClick(event) && peek?.close()}>
                {t`Open`}
              </Link>
            </Button>
          )
        }
      >
        <SheetTitle>{title}</SheetTitle>
      </SheetHeader>
      <SheetBody>{children}</SheetBody>
    </>
  );
}

export function PeekMessage({ title, description }: { title: string; description?: string }) {
  return (
    <PeekFrame title={title} path={null}>
      {description ? <EmptyState icon={<SearchX />} title={description} /> : <Spinner label={title} />}
    </PeekFrame>
  );
}

export function PeekNotFound() {
  const { t } = useLingui();

  return <PeekMessage title={t`Entry not found`} description={t`It was deleted, or you do not have access to it.`} />;
}
