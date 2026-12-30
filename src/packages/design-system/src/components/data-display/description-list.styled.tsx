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

  ${({ $layout }) =>
    $layout === DescriptionListLayout.Rows &&
    css`
      grid-template-columns: minmax(0, 1fr);

      & > div {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: var(--space-4);
        min-width: 0;
        padding-block: var(--space-2);
      }

      & > div + div {
        border-top: var(--border-width) solid var(--divider);
      }

      & dt {
        font-size: var(--font-size-sm);
        font-weight: var(--font-weight-medium);
        overflow-wrap: anywhere;
      }

      & dd {
        flex: none;
        font-variant-numeric: tabular-nums;
        text-align: right;
        white-space: nowrap;
      }

      @media (pointer: coarse) {
        & > div:has(button, a) {
          align-items: center;
          min-height: calc(var(--space-12) - var(--space-1));
        }
      }
    `}

  ${({ $layout }) =>
    $layout === DescriptionListLayout.Beside &&
    css`
      grid-template-columns: minmax(0, 1fr);

      & > div {
        min-width: 0;
        padding-block: var(--space-2);
        font-size: var(--font-size-sm);
        overflow-wrap: anywhere;
      }

      & > div + div {
        border-top: var(--border-width) solid var(--divider);
      }

      /* Inline, so that the value follows the last word of a name that wraps. */
      & dt,
      & dd {
        display: inline;
      }

      & dt {
        font-weight: var(--font-weight-medium);
      }

      & dd {
        margin-inline-start: var(--space-2);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }

      @media (pointer: coarse) {
        & > div:has(button, a) {
          padding-block: calc((var(--space-12) - var(--space-1) - 1lh) / 2);
        }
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
