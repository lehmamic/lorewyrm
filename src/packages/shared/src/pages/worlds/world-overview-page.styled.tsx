import { styled } from 'next-yak';

export const BannerTitle = styled.div`
  color: var(--on-accent);

  & h1 {
    color: inherit;
  }
`;

export const BannerMeta = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;

export const WorldText = styled.div`
  --measure-prose: 100%;

  min-width: 0;
`;

export const OverviewActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;
