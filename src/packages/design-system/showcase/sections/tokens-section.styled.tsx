import { styled } from 'next-yak';

export const SwatchGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: var(--space-3);
`;

export const Swatch = styled.div`
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
`;

export const SwatchColor = styled.div<{ $token: string }>`
  height: var(--space-12);
  border-bottom: var(--border-width) solid var(--border);
  background: ${({ $token }) => `var(${$token})`};
`;

export const SwatchName = styled.code`
  padding: var(--space-2) var(--space-2-5);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
`;

export const TypeSample = styled.div<{ $size: string }>`
  display: flex;
  align-items: baseline;
  gap: var(--space-4);
  font-size: ${({ $size }) => `var(${$size})`};
  line-height: var(--line-height-snug);
  min-width: 0;

  & > code {
    flex: none;
    width: 140px;
    color: var(--muted);
    font-family: var(--font-mono);
    font-size: var(--font-size-xs);
  }
`;

export const SpaceSample = styled.div<{ $size: string }>`
  display: flex;
  align-items: center;
  gap: var(--space-4);

  & > code {
    flex: none;
    width: 140px;
    color: var(--muted);
    font-family: var(--font-mono);
    font-size: var(--font-size-xs);
  }

  & > span {
    height: var(--space-3);
    width: ${({ $size }) => `var(${$size})`};
    border-radius: var(--radius-xs);
    background: var(--grad-brand);
  }
`;

export const ShapeSample = styled.div<{ $radius?: string; $shadow?: string }>`
  display: grid;
  place-items: center;
  height: 88px;
  border: var(--border-width) solid var(--border);
  border-radius: ${({ $radius }) => ($radius ? `var(${$radius})` : 'var(--radius-lg)')};
  background: var(--surface);
  box-shadow: ${({ $shadow }) => ($shadow ? `var(${$shadow})` : 'none')};
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: var(--font-size-xs);
`;
