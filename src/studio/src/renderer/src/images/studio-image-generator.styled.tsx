import { css, styled } from 'next-yak';

export const PictureFrame = styled.div<{ $isWide: boolean }>`
  position: relative;
  flex: none;
  align-self: center;
  width: 100%;
  max-width: calc(var(--space-16) * 5);
  aspect-ratio: 1;
  overflow: hidden;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);

  & img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  ${({ $isWide }) =>
    $isWide &&
    css`
      max-width: 100%;
      aspect-ratio: 16 / 9;
    `}
`;

export const PreviewTitle = styled.h3`
  margin: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
`;

export const Progress = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--text-2);
  font-size: var(--font-size-sm);

  &:empty {
    display: none;
  }
`;

export const Note = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
