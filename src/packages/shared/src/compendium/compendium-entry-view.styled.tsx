import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

import type { EntryViewArea } from './entry-view-area';

export const EntryViewGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, var(--measure-prose));
  gap: var(--space-4);

  @container ${mainArea.fromLaptop} {
    &[data-side] {
      grid-template-columns: minmax(0, var(--measure-prose)) minmax(0, var(--layout-side-panel-width));
      grid-template-rows: auto auto 1fr;
      grid-template-areas:
        'badges rolls'
        'body rolls'
        'body source';
      column-gap: var(--space-8);
    }

    &[data-side='picture'] {
      grid-template-rows: auto auto auto 1fr;
      grid-template-areas:
        'badges picture'
        'body picture'
        'body rolls'
        'body source';
    }

    &[data-side='facts'] {
      grid-template-areas:
        'badges facts'
        'body facts'
        'body source';
    }
  }
`;

export const EntryViewPart = styled.div<{ $area: EntryViewArea }>`
  min-width: 0;

  @container ${mainArea.fromLaptop} {
    [data-side] > & {
      grid-area: ${({ $area }) => $area};
    }
  }
`;

export const EntryFigure = styled.figure`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
`;

export const EntryImage = styled.img`
  align-self: flex-start;
  max-width: 100%;
  max-height: var(--popover-max-height);
  border-radius: var(--radius-md);
  object-fit: contain;
`;

export const EntryImageCredit = styled.figcaption`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
