import { css, styled } from 'next-yak';

import type { DisplayFrame } from './display-frame';

export const PluginDisplayFrame = styled.div<{ $frame: DisplayFrame }>`
  display: contents;

  ${({ $frame }) =>
    $frame !== 'none' &&
    css`
      --sheet-surface: var(--surface);

      display: block;
      min-width: 0;
      background: var(--surface);
      color: var(--text);
    `}

  ${({ $frame }) =>
    $frame === 'panel' &&
    css`
      --sheet-bleed: calc(var(--space-4) * -1) calc(var(--space-4) * -1) 0;
      --sheet-inset-radius: calc(var(--radius-lg) - var(--border-width)) calc(var(--radius-lg) - var(--border-width)) 0
        0;

      padding: var(--space-4);
      border: var(--border-width) solid var(--border);
      border-radius: var(--radius-lg);
    `}

  ${({ $frame }) =>
    $frame === 'edge-to-edge' &&
    css`
      --sheet-bleed: calc(var(--space-3) * -1) calc(var(--space-3-5) * -1) 0;
      --sheet-inset-radius: 0;

      margin: calc(var(--space-3) * -1) calc(var(--space-3-5) * -1);
      padding: var(--space-3) var(--space-3-5);
    `}
`;
