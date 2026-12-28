import { useLingui } from '@lingui/react/macro';

import { Button, ControlSize, SettingsSectionFooter } from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';

export const rowsPerStep = 50;

export function ShowMoreFooter({
  visible,
  total,
  onShow,
}: {
  visible: number;
  total: number;
  onShow: (count: number) => void;
}) {
  const { t } = useLingui();
  const { locale } = useLocale();

  if (visible >= total) {
    return null;
  }

  const visibleCount = visible.toLocaleString(locale);
  const totalCount = total.toLocaleString(locale);

  return (
    <SettingsSectionFooter hint={t`${visibleCount} of ${totalCount} shown`}>
      <Button size={ControlSize.Small} onClick={() => onShow(visible + rowsPerStep)}>
        {t`Show more`}
      </Button>
    </SettingsSectionFooter>
  );
}
