import { css, styled } from 'next-yak';

import { viewport } from '@lorewyrm/design-system';

export const PreviewFrame = styled.div<{ $isPicture: boolean }>`
  display: contents;

  ${({ $isPicture }) =>
    $isPicture &&
    css`
      --layout-shell-top-height: 0px;

      & *,
      & *::before,
      & *::after {
        animation-duration: 0s !important;
        animation-delay: 0s !important;
        animation-iteration-count: 1 !important;
        transition: none !important;
      }
    `}
`;

// Why: the app has its tool rail here, without it the sheet would be wider than there.
export const RailSpace = styled.div`
  flex: none;
  width: var(--layout-tool-rail-width);

  @media ${viewport.phone} {
    display: none;
  }
`;

export const BarCharacter = styled.div`
  display: flex;
  flex: 0 1 calc(var(--space-12) * 6);
  min-width: 0;

  & > button {
    flex: 1;
    min-width: 0;
  }
`;

export const BuildOutput = styled.pre`
  margin: var(--space-2) 0 0;
  font-family: var(--font-mono);
  font-size: var(--font-size-xs);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

export const SheetPlace = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
`;

export const Waiting = styled.div`
  display: flex;
  justify-content: center;
  padding: var(--space-8);
  font-size: var(--font-size-xl);
`;
