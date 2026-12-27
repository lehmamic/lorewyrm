import { Unlink } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef } from 'react';

import { ControlSize, IconButton } from '@lorewyrm/design-system';

import { LinkedFacts, LinkedItem, LinkedRoot, LinkedTitle } from './linked-list.styled';

const rootAttribute = 'data-linked-root';

export const linkedRootProps = { [rootAttribute]: true, tabIndex: -1 };

export function LinkedSection({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <LinkedRoot aria-labelledby={labelledBy} {...linkedRootProps}>
      {children}
    </LinkedRoot>
  );
}

// The button can vanish under the focus, with its row or alone, and the focus would fall to the page
function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const button = ref.current!;
    return () => {
      if (document.activeElement !== button) {
        return;
      }
      const row = button.closest('li')!;
      const places = [
        row,
        row.nextElementSibling,
        row.previousElementSibling,
        button.closest(`[${rootAttribute}]`),
      ] as (HTMLElement | null)[];
      queueMicrotask(() => places.find((place) => place?.isConnected)?.focus());
    };
  }, []);

  return (
    <IconButton ref={ref} label={label} icon={<Unlink aria-hidden />} size={ControlSize.Small} onClick={onClick} />
  );
}

export type LinkedRowProps = {
  title: ReactNode;
  icon?: ReactNode;
  remove?: { label: string; onRemove: () => void } | null;
  children?: ReactNode;
};

export function LinkedRow({ title, icon, remove, children }: LinkedRowProps) {
  return (
    <LinkedItem tabIndex={-1}>
      <LinkedFacts>
        <LinkedTitle>
          {icon}
          {title}
        </LinkedTitle>
        {children}
      </LinkedFacts>
      {remove && <RemoveButton label={remove.label} onClick={remove.onRemove} />}
    </LinkedItem>
  );
}
