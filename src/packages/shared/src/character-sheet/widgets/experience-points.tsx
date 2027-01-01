import { Trans } from '@lingui/react/macro';

import { Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { PluginPack, SheetField } from '@lorewyrm/plugin-api';

import { ValueName } from '../../rule-engine/value-name';
import { boundKey } from '../bind-value';

type ExperiencePointsProps = {
  pack: PluginPack;
  field: SheetField;
  hasNext: boolean;
  reached: string;
  needed: string;
};

export function ExperiencePoints({ pack, field, hasNext, reached, needed }: ExperiencePointsProps) {
  const valueKey = boundKey(field.bind);

  return (
    <Text size={TextSize.Small} color={TextColor.Muted}>
      {hasNext ? (
        <Trans>
          {reached} of {needed}{' '}
          <ValueName pack={pack} valueKey={valueKey}>
            XP
          </ValueName>
        </Trans>
      ) : (
        <Trans>
          {reached}{' '}
          <ValueName pack={pack} valueKey={valueKey}>
            XP
          </ValueName>
        </Trans>
      )}
    </Text>
  );
}
