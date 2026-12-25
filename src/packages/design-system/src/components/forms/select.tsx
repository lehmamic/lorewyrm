import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { Select as RadixSelect } from 'radix-ui';
import { type ComponentProps, Fragment, type PointerEvent, type ReactNode, type Ref } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { ControlSize } from '../core/control-size';
import { useFieldControl } from './field-context';
import {
  SelectContentRoot,
  SelectItemIndicator,
  SelectItemRoot,
  SelectLabelRoot,
  SelectScrollButton,
  SelectSeparatorRoot,
  SelectTriggerRoot,
  SelectViewport,
  TriggerValue,
} from './select.styled';

export const SelectRoot = RadixSelect.Root;
export const SelectGroup = RadixSelect.Group;

export type SelectTriggerProps = ComponentProps<typeof RadixSelect.Trigger> & {
  size?: ControlSize;
  placeholder?: ReactNode;
  invalid?: boolean;
};

export function SelectTrigger({
  size = ControlSize.Medium,
  placeholder,
  invalid,
  children,
  onPointerDown,
  ...props
}: SelectTriggerProps) {
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': invalid ? true : undefined,
    disabled: props.disabled,
  });

  // Radix keeps the browser from focusing the trigger when the mouse opens it.
  const focusOnMouse = (event: PointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(event);
    if (event.pointerType === 'mouse') {
      event.currentTarget.focus();
    }
  };

  return (
    <SelectTriggerRoot data-size={size} {...props} {...control} onPointerDown={focusOnMouse}>
      <TriggerValue>{children ?? <RadixSelect.Value placeholder={placeholder} />}</TriggerValue>
      <RadixSelect.Icon asChild>
        <ChevronDown aria-hidden />
      </RadixSelect.Icon>
    </SelectTriggerRoot>
  );
}

export function SelectContent({
  children,
  position = 'popper',
  sideOffset = 4,
  ...props
}: ComponentProps<typeof RadixSelect.Content>) {
  const container = usePortalContainer();
  return (
    <RadixSelect.Portal container={container}>
      <SelectContentRoot position={position} sideOffset={sideOffset} collisionPadding={8} {...props}>
        <RadixSelect.ScrollUpButton asChild>
          <SelectScrollButton>
            <ChevronUp aria-hidden />
          </SelectScrollButton>
        </RadixSelect.ScrollUpButton>
        <SelectViewport>{children}</SelectViewport>
        <RadixSelect.ScrollDownButton asChild>
          <SelectScrollButton>
            <ChevronDown aria-hidden />
          </SelectScrollButton>
        </RadixSelect.ScrollDownButton>
      </SelectContentRoot>
    </RadixSelect.Portal>
  );
}

export function SelectItem({ children, ...props }: ComponentProps<typeof RadixSelect.Item>) {
  return (
    <SelectItemRoot {...props}>
      <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
      <SelectItemIndicator>
        <Check aria-hidden />
      </SelectItemIndicator>
    </SelectItemRoot>
  );
}

export function SelectLabel(props: ComponentProps<typeof RadixSelect.Label>) {
  return <SelectLabelRoot {...props} />;
}

export function SelectSeparator(props: ComponentProps<typeof RadixSelect.Separator>) {
  return <SelectSeparatorRoot {...props} />;
}

export type SelectOption = {
  value: string;
  label: ReactNode;
  disabled?: boolean;
};

export type SelectOptionGroup = {
  label: ReactNode;
  options: SelectOption[];
};

export type SelectProps = {
  options: Array<SelectOption | SelectOptionGroup>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: ReactNode;
  size?: ControlSize;
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  ref?: Ref<HTMLButtonElement>;
};

function isGroup(option: SelectOption | SelectOptionGroup): option is SelectOptionGroup {
  return 'options' in option;
}

export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  size,
  invalid,
  disabled,
  required,
  name,
  ...triggerProps
}: SelectProps) {
  return (
    <SelectRoot
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      disabled={disabled}
      required={required}
      name={name}
    >
      <SelectTrigger size={size} placeholder={placeholder} invalid={invalid} disabled={disabled} {...triggerProps} />
      <SelectContent>
        {options.map((option, index) =>
          isGroup(option) ? (
            <Fragment key={`group-${index}`}>
              {index > 0 && <SelectSeparator />}
              <SelectGroup>
                <SelectLabel>{option.label}</SelectLabel>
                {option.options.map((item) => (
                  <SelectItem key={item.value} value={item.value} disabled={item.disabled}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </Fragment>
          ) : (
            <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </SelectItem>
          ),
        )}
      </SelectContent>
    </SelectRoot>
  );
}
