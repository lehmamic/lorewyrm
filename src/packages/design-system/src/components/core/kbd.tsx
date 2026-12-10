import type { HTMLAttributes, Ref } from 'react';

import { KbdGroup as StyledKbdGroup, StyledKbd } from './kbd.styled';

export type KbdProps = HTMLAttributes<HTMLElement> & {
  ref?: Ref<HTMLElement>;
};

export function Kbd(props: KbdProps) {
  return <StyledKbd translate="no" {...props} />;
}

export function KbdGroup(props: HTMLAttributes<HTMLSpanElement>) {
  return <StyledKbdGroup {...props} />;
}
