import type { HTMLAttributes, Ref } from 'react';
import { DescriptionListLayout } from './description-list-layout';
import { StyledDescriptionList } from './description-list.styled';

export { DescriptionDetails, DescriptionItem, DescriptionTerm } from './description-list.styled';

export type DescriptionListProps = HTMLAttributes<HTMLDListElement> & {
  layout?: DescriptionListLayout;
  ref?: Ref<HTMLDListElement>;
};

export function DescriptionList({ layout = DescriptionListLayout.Grid, ...props }: DescriptionListProps) {
  return <StyledDescriptionList $layout={layout} {...props} />;
}
