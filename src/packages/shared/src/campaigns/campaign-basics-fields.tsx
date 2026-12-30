import { useLingui } from '@lingui/react/macro';

import { Field, Input, NumberInput, SegmentedControl } from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';
import { MarkdownInput } from '../markdown/markdown-input';
import type { RuleSystemOption } from '../rule-systems/rule-system-option';
import { RuleSystemSelect } from '../rule-systems/rule-system-select';
import { useStartLevelHint } from '../rule-systems/use-start-level-hint';
import { type CampaignBasicsDraft, campaignPitchMaxLength, isCampaignPitchValid } from './campaign-basics-draft';
import { CampaignKind, useCampaignLabels } from './use-campaign-labels';

type CampaignBasicsFieldsProps = {
  value: CampaignBasicsDraft;
  onChange: (value: CampaignBasicsDraft) => void;
  ruleSystems: ReadonlyArray<RuleSystemOption>;
  lockedRuleSystemHint?: string | null;
};

export function CampaignBasicsFields({
  value,
  onChange,
  ruleSystems,
  lockedRuleSystemHint,
}: CampaignBasicsFieldsProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { kindLabel } = useCampaignLabels();
  const pitchMaxLength = campaignPitchMaxLength;
  const startLevelHint = useStartLevelHint(
    ruleSystems.find(({ id }) => id === value.ruleSystemId),
    value.startLevel,
  );

  return (
    <>
      <Field label={t`Kind`}>
        <SegmentedControl
          value={value.kind}
          onValueChange={(kind) => onChange({ ...value, kind: kind as CampaignKind })}
          options={[
            { value: CampaignKind.Campaign, label: kindLabel(CampaignKind.Campaign) },
            { value: CampaignKind.OneShot, label: kindLabel(CampaignKind.OneShot) },
          ]}
        />
      </Field>
      <Field label={t`Name`} required>
        <Input
          value={value.name}
          maxLength={120}
          placeholder={t`e.g. The Sunken Crown`}
          onChange={(event) => onChange({ ...value, name: event.target.value })}
        />
      </Field>
      <Field
        label={t`Pitch`}
        description={t`Optional. One or two sentences for your players.`}
        error={
          isCampaignPitchValid(value.pitch) ? undefined : t`The pitch can have at most ${pitchMaxLength} characters.`
        }
      >
        <MarkdownInput value={value.pitch} minRows={2} onChange={(pitch) => onChange({ ...value, pitch })} />
      </Field>
      <Field label={t`Rule system`} required description={lockedRuleSystemHint ?? undefined}>
        <RuleSystemSelect
          systems={ruleSystems}
          value={value.ruleSystemId}
          disabled={Boolean(lockedRuleSystemHint)}
          onValueChange={(ruleSystemId) => onChange({ ...value, ruleSystemId })}
        />
      </Field>
      <Field label={t`Start level`} required description={startLevelHint}>
        <NumberInput
          value={value.startLevel}
          min={1}
          max={20}
          locale={locale}
          decrementLabel={t`Lower level`}
          incrementLabel={t`Higher level`}
          onValueChange={(startLevel) => onChange({ ...value, startLevel })}
        />
      </Field>
    </>
  );
}
