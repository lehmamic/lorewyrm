import { css, styled } from 'next-yak';

import { focusRing } from '../../styles/focus';

export const ImagePickerRoot = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-4);
`;

export const ImagePreview = styled.div<{ $isRound?: boolean }>`
  display: grid;
  flex: none;
  place-items: center;
  width: calc(var(--space-12) * 2);
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border: var(--border-width) dashed var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface-2);
  color: var(--muted);

  & img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  & svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }

  ${({ $isRound }) =>
    $isRound &&
    css`
      width: var(--space-16);
      aspect-ratio: 1;
      border-radius: var(--radius-full);
    `}
`;

export const ImagePickerBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const ImagePickerActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;

export const ImagePickerHint = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const HiddenFileInput = styled.input`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  ${focusRing};
`;
