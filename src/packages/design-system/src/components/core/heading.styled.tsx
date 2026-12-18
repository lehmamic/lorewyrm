import { css, styled } from 'next-yak';

import { HeadingSize } from './heading-size';

const headingStyles = css<{ $size: HeadingSize }>`
  margin: 0;
  color: var(--text);
  font-family: var(--font-heading);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-tight);
  line-height: var(--line-height-tight);
  text-wrap: balance;
  overflow-wrap: break-word;
  scroll-margin-top: var(--space-6);

  ${({ $size }) =>
    $size === HeadingSize.Small &&
    css`
      font-size: var(--font-size-base);
      line-height: var(--line-height-snug);
    `}

  ${({ $size }) =>
    $size === HeadingSize.Medium &&
    css`
      font-size: var(--font-size-md);
      line-height: var(--line-height-snug);
    `}

  ${({ $size }) =>
    $size === HeadingSize.Large &&
    css`
      font-size: var(--font-size-xl);
    `}

  ${({ $size }) =>
    $size === HeadingSize.ExtraLarge &&
    css`
      font-size: var(--font-size-2xl);
    `}

  ${({ $size }) =>
    $size === HeadingSize.Display &&
    css`
      font-size: var(--font-size-3xl);
      font-weight: var(--font-weight-extrabold);
    `}
`;

export const Heading1 = styled.h1<{ $size: HeadingSize }>`
  ${headingStyles};
`;

export const Heading2 = styled.h2<{ $size: HeadingSize }>`
  ${headingStyles};
`;

export const Heading3 = styled.h3<{ $size: HeadingSize }>`
  ${headingStyles};
`;

export const Heading4 = styled.h4<{ $size: HeadingSize }>`
  ${headingStyles};
`;

export const Heading5 = styled.h5<{ $size: HeadingSize }>`
  ${headingStyles};
`;

export const Heading6 = styled.h6<{ $size: HeadingSize }>`
  ${headingStyles};
`;
