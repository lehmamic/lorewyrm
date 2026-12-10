import { type ComponentProps, type ReactNode, useId } from 'react';

import {
  SettingRowControl,
  SettingRowHint,
  SettingRowLabel,
  SettingRowRoot,
  SettingRowText,
  SettingsLayoutAside,
  SettingsLayoutBody,
  SettingsLayoutRoot,
  SettingsSectionCard,
  SettingsSectionDescription,
  SettingsSectionHeader,
  SettingsSectionRoot,
  SettingsSectionTitle,
} from './settings-layout.styled';

export type SettingsLayoutProps = {
  navigation: ReactNode;
  children: ReactNode;
  className?: string;
};

export function SettingsLayout({ navigation, children, className }: SettingsLayoutProps) {
  return (
    <SettingsLayoutRoot className={className}>
      <SettingsLayoutAside>{navigation}</SettingsLayoutAside>
      <SettingsLayoutBody>{children}</SettingsLayoutBody>
    </SettingsLayoutRoot>
  );
}

export type SettingsSectionProps = {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function SettingsSection({ title, description, children, className }: SettingsSectionProps) {
  const titleId = useId();

  return (
    <SettingsSectionRoot aria-labelledby={titleId} className={className}>
      <SettingsSectionHeader>
        <SettingsSectionTitle id={titleId}>{title}</SettingsSectionTitle>
        {description && <SettingsSectionDescription>{description}</SettingsSectionDescription>}
      </SettingsSectionHeader>
      <SettingsSectionCard>{children}</SettingsSectionCard>
    </SettingsSectionRoot>
  );
}

export type SettingRowProps = Omit<ComponentProps<'div'>, 'children'> & {
  label: ReactNode;
  hint?: ReactNode;
  labelId?: string;
  children?: ReactNode;
};

export function SettingRow({ label, hint, labelId, children, ...props }: SettingRowProps) {
  return (
    <SettingRowRoot {...props}>
      <SettingRowText>
        <SettingRowLabel id={labelId}>{label}</SettingRowLabel>
        {hint && <SettingRowHint>{hint}</SettingRowHint>}
      </SettingRowText>
      {children && <SettingRowControl>{children}</SettingRowControl>}
    </SettingRowRoot>
  );
}
