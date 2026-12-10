import type { HTMLAttributes, Ref } from 'react';

import { StyledDescriptionList } from './description-list.styled';
import { DescriptionListLayout } from './description-list-layout';

export { DescriptionDetails, DescriptionItem, DescriptionTerm } from './description-list.styled';

export type DescriptionListProps = HTMLAttributes<HTMLDListElement> & {
  layout?: DescriptionListLayout;
  ref?: Ref<HTMLDListElement>;
};

export function DescriptionList({ layout = DescriptionListLayout.Grid, ...props }: DescriptionListProps) {
  return <StyledDescriptionList $layout={layout} {...props} />;
}
