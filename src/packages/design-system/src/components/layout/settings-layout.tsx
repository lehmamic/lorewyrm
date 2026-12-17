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
  SettingsSectionBodyRoot,
  SettingsSectionCard,
  SettingsSectionDescription,
  SettingsSectionFooterActions,
  SettingsSectionFooterHint,
  SettingsSectionFooterRoot,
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

export const SettingsSectionTone = {
  Default: 'default' as SettingsSectionTone,
  Danger: 'danger' as SettingsSectionTone,
};
export type SettingsSectionTone = 'default' | 'danger';

export type SettingsSectionProps = {
  title: ReactNode;
  description?: ReactNode;
  tone?: SettingsSectionTone;
  children: ReactNode;
  className?: string;
};

export function SettingsSection({
  title,
  description,
  tone = SettingsSectionTone.Default,
  children,
  className,
}: SettingsSectionProps) {
  const titleId = useId();

  return (
    <SettingsSectionRoot aria-labelledby={titleId} className={className}>
      <SettingsSectionHeader>
        <SettingsSectionTitle id={titleId}>{title}</SettingsSectionTitle>
        {description && <SettingsSectionDescription>{description}</SettingsSectionDescription>}
      </SettingsSectionHeader>
      <SettingsSectionCard data-tone={tone}>{children}</SettingsSectionCard>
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

export type SettingsSectionBodyProps = {
  children: ReactNode;
  className?: string;
};

export function SettingsSectionBody({ children, className }: SettingsSectionBodyProps) {
  return <SettingsSectionBodyRoot className={className}>{children}</SettingsSectionBodyRoot>;
}

export type SettingsSectionFooterProps = {
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function SettingsSectionFooter({ hint, children, className }: SettingsSectionFooterProps) {
  return (
    <SettingsSectionFooterRoot className={className}>
      {hint && <SettingsSectionFooterHint>{hint}</SettingsSectionFooterHint>}
      <SettingsSectionFooterActions>{children}</SettingsSectionFooterActions>
    </SettingsSectionFooterRoot>
  );
}
