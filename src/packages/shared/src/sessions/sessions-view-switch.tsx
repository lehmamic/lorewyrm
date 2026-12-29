import { useLingui } from '@lingui/react/macro';
import { CalendarDays, List } from 'lucide-react';
import { type RefObject, useEffect, useRef } from 'react';

import { SegmentedControl } from '@lorewyrm/design-system';

import { SessionsView } from './use-sessions-view';

type SessionsViewSwitchProps = {
  view: SessionsView;
  wasUsed: RefObject<boolean>;
  onChange: (view: SessionsView) => void;
};

export function SessionsViewSwitch({ view, wasUsed, onChange }: SessionsViewSwitchProps) {
  const { t } = useLingui();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (wasUsed.current) {
      wasUsed.current = false;
      rootRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    }
  }, [wasUsed]);

  return (
    <div ref={rootRef}>
      <SegmentedControl
        aria-label={t`View`}
        value={view}
        onValueChange={(value) => {
          wasUsed.current = true;
          onChange(value as SessionsView);
        }}
        options={[
          { value: SessionsView.List, label: t`List`, icon: <List aria-hidden /> },
          { value: SessionsView.Calendar, label: t`Calendar`, icon: <CalendarDays aria-hidden /> },
        ]}
      />
    </div>
  );
}
