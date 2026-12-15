import { ChevronDown } from 'lucide-react';
import { Accordion as RadixAccordion } from 'radix-ui';
import type { ComponentProps } from 'react';

import {
  AccordionContentInner,
  AccordionHeader,
  StyledAccordionContent,
  StyledAccordionItem,
  StyledAccordionTrigger,
} from './accordion.styled';

export const Accordion = RadixAccordion.Root;

export function AccordionItem(props: ComponentProps<typeof RadixAccordion.Item>) {
  return <StyledAccordionItem {...props} />;
}

export function AccordionTrigger({ children, ...props }: ComponentProps<typeof RadixAccordion.Trigger>) {
  return (
    <AccordionHeader>
      <StyledAccordionTrigger {...props}>
        {children}
        <ChevronDown aria-hidden />
      </StyledAccordionTrigger>
    </AccordionHeader>
  );
}

export function AccordionContent({ children, ...props }: ComponentProps<typeof RadixAccordion.Content>) {
  return (
    <StyledAccordionContent {...props}>
      <AccordionContentInner>{children}</AccordionContentInner>
    </StyledAccordionContent>
  );
}
