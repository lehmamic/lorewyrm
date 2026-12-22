import { styled } from 'next-yak';

export const StyledBanner = styled.section`
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--text);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-snug);
`;

export const BannerBody = styled.div`
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
`;

export const BannerText = styled.div`
  display: flex;
  flex: 1 1 calc(var(--space-12) * 5);
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const BannerTitle = styled.p`
  margin: 0;
  font-weight: var(--font-weight-semibold);
`;

export const BannerDescription = styled.p`
  margin: 0;
  color: var(--text-2);
`;
