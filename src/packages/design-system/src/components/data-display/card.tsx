import type { HTMLAttributes, Ref } from 'react';
import { CardVariant } from './card-variant';
import { StyledCard, StyledCardSlot } from './card.styled';

export { CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './card.styled';

export type CardProps = HTMLAttributes<HTMLDivElement> & {
  variant?: CardVariant;
  asChild?: boolean;
  ref?: Ref<HTMLDivElement>;
};

export function Card({ variant = CardVariant.Default, asChild, ...props }: CardProps) {
  if (asChild) {
    return <StyledCardSlot $variant={variant} {...props} />;
  }

  return <StyledCard $variant={variant} {...props} />;
}
