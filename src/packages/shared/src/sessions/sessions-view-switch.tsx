import { useLingui } from '@lingui/react/macro';
import { CalendarDays, List } from 'lucide-react';

import { SegmentedControl } from '@lorewyrm/design-system';

import { SessionsView } from './use-sessions-view';

export function SessionsViewSwitch({ view, onChange }: { view: SessionsView; onChange: (view: SessionsView) => void }) {
  const { t } = useLingui();

  return (
    <SegmentedControl
      aria-label={t`View`}
      value={view}
      onValueChange={(value) => onChange(value as SessionsView)}
      options={[
        { value: SessionsView.List, label: t`List`, icon: <List aria-hidden /> },
        { value: SessionsView.Calendar, label: t`Calendar`, icon: <CalendarDays aria-hidden /> },
      ]}
    />
  );
}
