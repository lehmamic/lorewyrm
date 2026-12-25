import { css, styled } from 'next-yak';

import { Heading, Text } from '@lorewyrm/design-system';

const headerLine = css`
  padding: var(--header-padding, 0);
  border-radius: var(--radius-sm);
  background: var(--header-bg, transparent);
`;

export const HeaderLineHeading = styled(Heading)`
  && {
    ${headerLine};

    color: var(--header-text, var(--text));
  }
`;

export const HeaderLineText = styled(Text)`
  && {
    ${headerLine};

    color: var(--header-text, var(--text-2));
  }
`;
