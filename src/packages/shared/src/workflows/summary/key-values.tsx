import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Heading,
  HeadingSize,
  Spinner,
  Text,
  TextColor,
} from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import { missingValue } from '../../character-sheet/widgets/widget-props';
import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { keyValue } from './key-value';
import { SummarySection, ValueHint } from './step-summary.styled';

type KeyValuesProps = {
  keys: readonly string[];
  character: CharacterDraft;
  pack: PluginPack;
  sheet: CharacterSheetData | null;
};

function KeyValueList({ keys, character, pack, sheet }: KeyValuesProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();

  if (!sheet) {
    return <Spinner label={t`Calculating the values`} />;
  }
  if (sheet.hasFailed) {
    return <Text color={TextColor.Muted}>{t`The values cannot be calculated yet.`}</Text>;
  }
  return (
    <DescriptionList>
      {keys.map((key) => {
        const { text, modifier, isMaximum } = keyValue(key, character, sheet.stats, localize);
        const hint = isMaximum ? t`Maximum` : modifier;
        const shown = measures.labelled({ label: valueLabel(pack, key, localize), value: text ?? missingValue });
        return (
          <DescriptionItem key={key}>
            <DescriptionTerm>{shown.label}</DescriptionTerm>
            <DescriptionDetails>
              <PluginText>{shown.value}</PluginText>
              {hint && <ValueHint> ({hint})</ValueHint>}
            </DescriptionDetails>
          </DescriptionItem>
        );
      })}
    </DescriptionList>
  );
}

export function KeyValues(props: KeyValuesProps) {
  const { t } = useLingui();
  const headingId = useId();

  return (
    <SummarySection aria-labelledby={headingId}>
      <Heading level={3} size={HeadingSize.Small} id={headingId}>
        {t`At a glance`}
      </Heading>
      <KeyValueList {...props} />
    </SummarySection>
  );
}
