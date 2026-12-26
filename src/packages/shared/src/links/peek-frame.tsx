import { useLingui } from '@lingui/react/macro';
import { SearchX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Button, ControlSize, EmptyState, Spinner, ToolPanelBody } from '@lorewyrm/design-system';

import { isPlainClick } from '../routing/is-plain-click';
import { useSideToolFrame } from '../side-tools/side-tool-frame';
import { SideToolHeader } from '../side-tools/side-tool-header';

export function PeekFrame({ title, path, children }: { title: ReactNode; path: string | null; children: ReactNode }) {
  const { t } = useLingui();
  const { onLeave, staysHere } = useSideToolFrame();

  return (
    <>
      <SideToolHeader
        title={title}
        actions={
          path &&
          !staysHere && (
            <Button asChild size={ControlSize.Small}>
              <Link to={path} onClick={(event) => isPlainClick(event) && onLeave?.()}>
                {t`Open`}
              </Link>
            </Button>
          )
        }
      />
      <ToolPanelBody>{children}</ToolPanelBody>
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
