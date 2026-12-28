import { styled } from 'next-yak';

export const MeterRoot = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-1);
  width: 100%;
  min-width: 0;
`;

export const MeterTrack = styled.div<{ $share: number }>`
  flex: ${({ $share }) => $share} 1 0;
  min-width: var(--space-12);
`;

export const MeterTemporary = styled.span<{ $share: number }>`
  box-sizing: border-box;
  flex: ${({ $share }) => $share} 1 0;
  min-width: var(--space-4);
  height: var(--space-2);
  border: 1px solid var(--info);
  border-radius: var(--radius-full);
  background: repeating-linear-gradient(
    135deg,
    var(--info) 0 var(--space-0-5),
    var(--info-soft) var(--space-0-5) var(--space-1)
  );

  @media (forced-colors: active) {
    forced-color-adjust: none;
    border-color: CanvasText;
    background: repeating-linear-gradient(
      135deg,
      CanvasText 0 var(--space-0-5),
      Canvas var(--space-0-5) var(--space-1)
    );
  }
`;
