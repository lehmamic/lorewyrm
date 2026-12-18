import { type ReactNode, useEffect, useId, useRef, useState } from 'react';

import { Button } from '../core/button';
import { ButtonVariant } from '../core/button-variant';
import { ControlSize } from '../core/control-size';
import { ExpandableClip, ExpandableRoot } from './expandable.styled';

export type ExpandableProps = {
  moreLabel: string;
  lessLabel: string;
  children: ReactNode;
};

export function Expandable({ moreLabel, lessLabel, children }: ExpandableProps) {
  const clipId = useId();
  const clipRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isClipped, setIsClipped] = useState(false);

  useEffect(() => {
    const clip = clipRef.current;
    const content = contentRef.current;
    if (isOpen || !clip || !content) {
      return;
    }
    const measure = () => setIsClipped(clip.scrollHeight > clip.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, [isOpen]);

  return (
    <ExpandableRoot>
      <ExpandableClip ref={clipRef} id={clipId} $isOpen={isOpen} $isFaded={isClipped && !isOpen}>
        <div ref={contentRef}>{children}</div>
      </ExpandableClip>
      {(isClipped || isOpen) && (
        <Button
          variant={ButtonVariant.Ghost}
          size={ControlSize.Small}
          aria-expanded={isOpen}
          aria-controls={clipId}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? lessLabel : moreLabel}
        </Button>
      )}
    </ExpandableRoot>
  );
}
