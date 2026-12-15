import { css, styled } from 'next-yak';

import { DescriptionListLayout } from './description-list-layout';

export const StyledDescriptionList = styled.dl<{ $layout: DescriptionListLayout }>`
  display: grid;
  margin: 0;
  min-width: 0;

  ${({ $layout }) =>
    $layout === DescriptionListLayout.Grid &&
    css`
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-16) * 2.5)), 1fr));
      gap: var(--space-3) var(--space-5);

      & > div {
        display: flex;
        flex-direction: column;
        gap: var(--space-0-5);
        min-width: 0;
      }

      & dt {
        font-size: var(--font-size-2xs);
        letter-spacing: var(--tracking-wide);
        text-transform: uppercase;
      }
    `}

  ${({ $layout }) =>
    $layout === DescriptionListLayout.Inline &&
    css`
      grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
      gap: var(--space-2) var(--space-5);

      & > div {
        display: contents;
      }

      & dt {
        font-size: var(--font-size-sm);
      }
    `}
`;

export const DescriptionItem = styled.div``;

export const DescriptionTerm = styled.dt`
  min-width: 0;
  color: var(--muted);
  font-weight: var(--font-weight-semibold);
`;

export const DescriptionDetails = styled.dd`
  min-width: 0;
  margin: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  overflow-wrap: break-word;
`;
