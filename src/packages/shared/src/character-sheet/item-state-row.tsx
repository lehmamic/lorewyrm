import { Check, TriangleAlert } from 'lucide-react';
import { type ReactNode, useId } from 'react';

import { Switch } from '@lorewyrm/design-system';

import {
  ItemStateControl,
  ItemStateDetail,
  ItemStateLine,
  ItemStateMark,
  ItemStateName,
  ItemStateReason,
} from './item-state-row.styled';

export type ItemStateRowProps = {
  rowKey: string;
  name: ReactNode;
  detail?: ReactNode;
  label: string;
  accessibleName: string;
  isOn: boolean;
  onToggle?: (isOn: boolean) => void;
  isDisabled?: boolean;
  reason?: string | null;
  describedBy?: string;
};

export function ItemStateRow({
  rowKey,
  name,
  detail,
  label,
  accessibleName,
  isOn,
  onToggle,
  isDisabled,
  reason,
  describedBy,
}: ItemStateRowProps) {
  const reasonId = useId();
  const descriptions = [reason ? reasonId : null, describedBy].filter(Boolean).join(' ');

  return (
    <ItemStateLine data-row={rowKey}>
      <ItemStateName>
        {name}
        {detail && <ItemStateDetail>{detail}</ItemStateDetail>}
      </ItemStateName>
      <ItemStateControl data-column="before">
        {onToggle ? (
          <Switch
            label={label}
            aria-label={accessibleName}
            aria-describedby={descriptions || undefined}
            checked={isOn}
            disabled={isDisabled}
            onCheckedChange={onToggle}
          />
        ) : (
          isOn && (
            <ItemStateMark>
              <Check aria-hidden />
              {label}
            </ItemStateMark>
          )
        )}
      </ItemStateControl>
      {reason && (
        <ItemStateReason id={reasonId} data-warning={isOn || undefined}>
          {isOn && <TriangleAlert aria-hidden />}
          {reason}
        </ItemStateReason>
      )}
    </ItemStateLine>
  );
}
