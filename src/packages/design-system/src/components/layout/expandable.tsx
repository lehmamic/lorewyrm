import { type FocusEvent, type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react';

import { Button } from '../core/button';
import { ButtonVariant } from '../core/button-variant';
import { ControlSize } from '../core/control-size';
import { ExpandableClip, ExpandableRoot } from './expandable.styled';

export type ExpandableProps = {
  moreLabel: string;
  lessLabel: string;
  preview?: ReactNode;
  // Shows this many lines with an ellipsis instead of the fixed height.
  lines?: number;
  // Accessible names of the button, which contain the visible label.
  moreName?: string;
  lessName?: string;
  children: ReactNode;
};

export function Expandable(props: ExpandableProps) {
  const { moreLabel, lessLabel, preview, lines, moreName, lessName, children } = props;
  const clipId = useId();
  const clipRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const closedHeight = useRef(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isClipped, setIsClipped] = useState(false);
  const hasPreview = preview !== undefined;

  useLayoutEffect(() => {
    const clip = clipRef.current;
    const content = contentRef.current;
    if (hasPreview || !clip || !content) {
      return;
    }
    const measure = () => {
      if (isOpen) {
        setIsOpen(content.scrollHeight > closedHeight.current + 1);
        return;
      }
      closedHeight.current = clip.clientHeight;
      setIsClipped(clip.scrollHeight > clip.clientHeight + 1);
    };
    measure();
    // Why: a clamped box keeps its size when only its text changes.
    const sizes = new ResizeObserver(measure);
    sizes.observe(clip);
    sizes.observe(content);
    const texts = new MutationObserver(measure);
    texts.observe(content, { subtree: true, childList: true, characterData: true });
    return () => {
      sizes.disconnect();
      texts.disconnect();
    };
  }, [isOpen, hasPreview, lines]);

  const openForHidden = ({ target }: FocusEvent<HTMLDivElement>) => {
    const clip = clipRef.current;
    if (!clip || isOpen || !isClipped || lines === undefined) {
      return;
    }
    // Why: the browser scrolls a clipped box to what gets the focus, which would hide the first lines.
    clip.scrollTop = 0;
    // Why: the ellipsis can also replace a link on the last shown line. A click must not move what is clicked.
    if (target.matches(':focus-visible')) {
      setIsOpen(true);
    }
  };

  return (
    <ExpandableRoot $isCompact={lines !== undefined}>
      <ExpandableClip
        ref={clipRef}
        id={clipId}
        $isOpen={isOpen || hasPreview}
        $isFaded={lines === undefined && isClipped && !isOpen && !hasPreview}
        $isClipped={isClipped}
        $lines={lines}
        onFocus={openForHidden}
      >
        <div ref={contentRef}>{hasPreview && !isOpen ? preview : children}</div>
      </ExpandableClip>
      {(hasPreview || isClipped || isOpen) && (
        <Button
          variant={ButtonVariant.Ghost}
          size={ControlSize.Small}
          data-expandable-toggle
          aria-label={isOpen ? lessName : moreName}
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
