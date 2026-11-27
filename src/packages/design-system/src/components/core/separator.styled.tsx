import { styled } from 'next-yak';
import { Separator } from 'radix-ui';

export const StyledSeparator = styled(Separator.Root)`
  flex: none;
  background: var(--border);

  &[data-orientation='horizontal'] {
    width: 100%;
    height: var(--border-width);
  }

  &[data-orientation='vertical'] {
    align-self: stretch;
    width: var(--border-width);
  }
`;
