import { type ReactNode, useId } from 'react';

import { Heading, HeadingSize, Text, TextColor } from '@lorewyrm/design-system';

import { ListGroupHeader, ListGroupRoot } from './list-controls.styled';

export type ListGroupProps = {
  name: string;
  count: number;
  children: (headingId: string) => ReactNode;
};

export function ListGroup({ name, count, children }: ListGroupProps) {
  const headingId = useId();

  return (
    <ListGroupRoot aria-labelledby={headingId}>
      <ListGroupHeader>
        <Heading level={2} size={HeadingSize.Small} id={headingId}>
          {name}
        </Heading>
        <Text color={TextColor.Muted}>{count}</Text>
      </ListGroupHeader>
      {children(headingId)}
    </ListGroupRoot>
  );
}
