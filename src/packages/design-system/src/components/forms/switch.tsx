import { Switch as RadixSwitch } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { ControlSize } from '../core/control-size';
import { useFieldControl } from './field-context';
import { SwitchRoot, SwitchRow, SwitchThumb } from './switch.styled';

export type SwitchProps = ComponentProps<typeof RadixSwitch.Root> & {
  label?: ReactNode;
  size?: ControlSize;
};

export function Switch({ label, size = ControlSize.Medium, className, ...props }: SwitchProps) {
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    disabled: props.disabled,
  });

  const toggle = (
    <SwitchRoot $size={size} className={label ? undefined : className} {...props} {...control}>
      <SwitchThumb />
    </SwitchRoot>
  );

  if (!label) {
    return toggle;
  }

  return (
    <SwitchRow className={className}>
      {toggle}
      {label}
    </SwitchRow>
  );
}
