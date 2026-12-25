import { styled } from 'next-yak';

export const PrintCardFacts = styled.dl`
  display: grid;
  flex: none;
  gap: var(--print-space-xs);
  margin: 0;
  font-size: var(--print-font-size-xs);

  & > div {
    display: flex;
    gap: var(--print-space-sm);
  }

  & dt {
    flex: none;
    font-weight: var(--font-weight-bold);
  }

  & dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
`;

export const PrintCardAbilities = styled.ul`
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: var(--print-space-xs);
  margin: 0;
  padding: var(--print-space-sm) 0;
  border-block: var(--border-width) solid var(--print-divider);
  font-size: var(--print-font-size-xs);
  list-style: none;
  text-align: center;

  & > li {
    display: grid;
  }
`;

export const PrintCardAbilityName = styled.span`
  font-weight: var(--font-weight-bold);
`;

export const PrintCardsRoot = styled.div`
  display: grid;
  gap: var(--print-card-gap);
`;

export const PrintCardsAttribution = styled.footer`
  width: calc(var(--print-card-width) * 3);
  --font-size-base: var(--print-font-size-xs);
  --line-height-relaxed: var(--line-height-tight);
  --measure-prose: none;
`;
