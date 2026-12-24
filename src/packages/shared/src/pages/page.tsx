import type { ReactNode, Ref } from 'react';

import { ContentArea, type ContentWidth, Cover, CoverColor, CoverSize, Heading } from '@lorewyrm/design-system';

import {
  BannerDescription,
  BannerIdentity,
  PageActions,
  PageDescription,
  PageHeader,
  PageHeading,
  PageIdentity,
} from './page.styled';

export { CardGrid, PageSection } from './page.styled';

type PageProps = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  width?: ContentWidth;
  headingRef?: Ref<HTMLHeadingElement>;
  avatar?: ReactNode;
  coverUrl?: string | null;
  children?: ReactNode;
};

export function Page({ title, description, actions, width, headingRef, avatar, coverUrl, children }: PageProps) {
  const heading = (
    <Heading level={1} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>
      {title}
    </Heading>
  );
  const buttons = actions && <PageActions>{actions}</PageActions>;

  const text = (
    <PageHeading>
      {heading}
      {description && <PageDescription>{description}</PageDescription>}
    </PageHeading>
  );

  const head = coverUrl ? (
    <>
      <Cover color={CoverColor.Slate} imageUrl={coverUrl} size={CoverSize.Banner} hasStrongScrim>
        <BannerIdentity>
          {avatar}
          <PageHeading>
            {heading}
            {description && <BannerDescription>{description}</BannerDescription>}
          </PageHeading>
        </BannerIdentity>
      </Cover>
      {buttons}
    </>
  ) : (
    <PageHeader>
      {avatar ? (
        <PageIdentity>
          {avatar}
          {text}
        </PageIdentity>
      ) : (
        text
      )}
      {buttons}
    </PageHeader>
  );

  return (
    <ContentArea width={width}>
      {head}
      {children}
    </ContentArea>
  );
}
