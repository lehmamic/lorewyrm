import { useLingui } from '@lingui/react/macro';

import { ControlSize, Switch } from '@lorewyrm/design-system';

type HidePlayedSwitchProps = {
  hidesPlayed: boolean;
  onChange: (hidesPlayed: boolean) => void;
};

export function HidePlayedSwitch({ hidesPlayed, onChange }: HidePlayedSwitchProps) {
  const { t } = useLingui();

  return <Switch size={ControlSize.Small} label={t`Hide played`} checked={hidesPlayed} onCheckedChange={onChange} />;
}
