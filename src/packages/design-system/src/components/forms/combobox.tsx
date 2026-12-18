import { Check, ChevronDown, Plus, Search } from 'lucide-react';
import { Popover } from 'radix-ui';
import { type ReactNode, type Ref, useMemo, useState } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { ControlSize } from '../core/control-size';
import {
  ComboboxContent,
  ComboboxTrigger,
  CommandRoot,
  CreateItem,
  Empty,
  Group,
  Item,
  ItemCheck,
  ItemDescription,
  ItemLabel,
  List,
  SearchField,
  SearchRow,
  TriggerValue,
} from './combobox.styled';
import { useFieldControl } from './field-context';

export type ComboboxOption = {
  value: string;
  label: string;
  description?: ReactNode;
  icon?: ReactNode;
  keywords?: string[];
  group?: string;
  disabled?: boolean;
};

export type ComboboxProps = {
  options: ComboboxOption[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string) => void;
  placeholder: ReactNode;
  searchPlaceholder: string;
  emptyText: ReactNode;
  onCreate?: (query: string) => void;
  createLabel?: (query: string) => ReactNode;
  size?: ControlSize;
  invalid?: boolean;
  disabled?: boolean;
  name?: string;
  id?: string;
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  'aria-label'?: string;
  'aria-describedby'?: string;
  ref?: Ref<HTMLButtonElement>;
};

export function Combobox({
  options,
  value,
  defaultValue = null,
  onValueChange,
  placeholder,
  searchPlaceholder,
  emptyText,
  onCreate,
  createLabel,
  size = ControlSize.Medium,
  invalid,
  disabled,
  name,
  className,
  open: openProp,
  onOpenChange,
  ref,
  ...props
}: ComboboxProps) {
  const container = usePortalContainer();
  const [innerValue, setInnerValue] = useState<string | null>(defaultValue);
  const [innerOpen, setInnerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = value === undefined ? innerValue : value;
  const open = openProp ?? innerOpen;
  const selected = options.find((option) => option.value === current);
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': invalid ? true : undefined,
    disabled,
  });

  const groups = useMemo(() => {
    const result = new Map<string, ComboboxOption[]>();

    for (const option of options) {
      const key = option.group ?? '';
      result.set(key, [...(result.get(key) ?? []), option]);
    }

    return [...result.entries()];
  }, [options]);

  const setOpen = (next: boolean) => {
    if (openProp === undefined) {
      setInnerOpen(next);
    }

    onOpenChange?.(next);

    if (!next) {
      setQuery('');
    }
  };

  const pick = (next: string) => {
    if (value === undefined) {
      setInnerValue(next);
    }

    onValueChange?.(next);
    setOpen(false);
  };

  const trimmed = query.trim();
  const canCreate =
    onCreate && trimmed !== '' && !options.some((option) => option.label.toLowerCase() === trimmed.toLowerCase());

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <ComboboxTrigger
          ref={ref}
          type="button"
          aria-label={props['aria-label']}
          data-empty={selected ? undefined : 'true'}
          data-size={size}
          className={className}
          {...control}
        >
          <TriggerValue>
            {selected?.icon}
            {selected ? selected.label : placeholder}
          </TriggerValue>
          <ChevronDown aria-hidden />
        </ComboboxTrigger>
      </Popover.Trigger>
      {name && <input type="hidden" name={name} value={current ?? ''} />}
      <Popover.Portal container={container}>
        <ComboboxContent
          aria-label={props['aria-label'] ?? searchPlaceholder}
          align="start"
          sideOffset={4}
          collisionPadding={8}
        >
          <CommandRoot loop>
            <SearchRow>
              <Search aria-hidden />
              <SearchField
                value={query}
                onValueChange={setQuery}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                autoComplete="off"
                spellCheck={false}
              />
            </SearchRow>
            <List>
              {!canCreate && <Empty>{emptyText}</Empty>}
              {groups.map(([group, items]) => (
                <Group key={group || 'default'} heading={group || undefined}>
                  {items.map((option) => (
                    <Item
                      key={option.value}
                      value={option.value}
                      keywords={[option.label, ...(option.keywords ?? [])]}
                      disabled={option.disabled}
                      data-checked={option.value === current ? 'true' : undefined}
                      onSelect={() => pick(option.value)}
                    >
                      {option.icon}
                      <ItemLabel>
                        {option.label}
                        {option.description && <ItemDescription> {option.description}</ItemDescription>}
                      </ItemLabel>
                      {option.value === current && (
                        <ItemCheck>
                          <Check aria-hidden />
                        </ItemCheck>
                      )}
                    </Item>
                  ))}
                </Group>
              ))}
              {canCreate && (
                <CreateItem
                  forceMount
                  value={`create:${trimmed}`}
                  onSelect={() => {
                    onCreate(trimmed);
                    setOpen(false);
                  }}
                >
                  <Plus aria-hidden />
                  {createLabel ? createLabel(trimmed) : trimmed}
                </CreateItem>
              )}
            </List>
          </CommandRoot>
        </ComboboxContent>
      </Popover.Portal>
    </Popover.Root>
  );
}
