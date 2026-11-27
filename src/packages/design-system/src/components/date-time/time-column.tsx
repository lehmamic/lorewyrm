import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { TimeColumnGroup, TimeColumnLabel, TimeColumnList, TimeOption } from './time-column.styled';

export type TimeColumnOption = {
  value: number;
  label: string;
};

type TimeColumnProps = {
  label: string;
  options: TimeColumnOption[];
  selected: number | null;
  onSelect: (value: number) => void;
};

export function TimeColumn({ label, options, selected, onSelect }: TimeColumnProps) {
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const listRef = useRef<HTMLDivElement>(null);
  const selectedIndex = options.findIndex((option) => option.value === selected);
  const [activeIndex, setActiveIndex] = useState(Math.max(0, selectedIndex));

  useEffect(() => {
    if (selectedIndex >= 0) {
      setActiveIndex(selectedIndex);
    }
  }, [selectedIndex]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const choose = (index: number) => {
    const option = options[index];

    if (!option) {
      return;
    }

    setActiveIndex(index);
    onSelect(option.value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, activeIndex + 1),
      ArrowUp: Math.max(0, activeIndex - 1),
      Home: 0,
      End: last,
      PageDown: Math.min(last, activeIndex + 5),
      PageUp: Math.max(0, activeIndex - 5),
    };

    if (event.key in moves) {
      event.preventDefault();
      choose(moves[event.key]);
    }
  };

  const optionId = (index: number) => `${baseId}-option-${index}`;

  return (
    <TimeColumnGroup>
      <TimeColumnLabel id={labelId}>{label}</TimeColumnLabel>
      <TimeColumnList
        ref={listRef}
        role="listbox"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-activedescendant={optionId(activeIndex)}
        onKeyDown={onKeyDown}
      >
        {options.map((option, index) => (
          <TimeOption
            key={option.value}
            id={optionId(index)}
            role="option"
            data-index={index}
            data-active={index === activeIndex}
            aria-selected={option.value === selected}
            onClick={() => choose(index)}
          >
            {option.label}
          </TimeOption>
        ))}
      </TimeColumnList>
    </TimeColumnGroup>
  );
}
