import type { ComponentProps } from 'react';

type HeadingProps = ComponentProps<'h1'> & { node?: unknown };

function shiftedHeading(Element: 'h3' | 'h4' | 'h5' | 'h6') {
  return function PanelHeading({ node: _node, ...props }: HeadingProps) {
    return <Element {...props} />;
  };
}

export const panelHeadings = {
  h1: shiftedHeading('h3'),
  h2: shiftedHeading('h4'),
  h3: shiftedHeading('h5'),
  h4: shiftedHeading('h6'),
  h5: shiftedHeading('h6'),
};
