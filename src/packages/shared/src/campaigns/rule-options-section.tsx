import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import {
  Button,
  ButtonVariant,
  SettingRow,
  SettingsSection,
  SettingsSectionFooter,
  Switch,
} from '@lorewyrm/design-system';
import type { RuleOption } from '@lorewyrm/plugin-api';

import { useSavedDraft } from '../app-steering/use-saved-draft';
import { useErrorToast } from '../feedback/use-error-toast';
import { useMeasures } from '../measures/use-measures';
import { useLocalize } from '../rule-engine/use-localize';
import { useRulePack } from '../rule-engine/use-rule-pack';
import type { RuleOptionSettings } from '../workflows/step-inputs';
import { useChangeCampaignRuleOptionsMutation } from './use-change-campaign-rule-options-mutation';

type RuleOptionRowProps = { option: RuleOption; isEnabled: boolean; onChange: (isEnabled: boolean) => void };

function RuleOptionRow({ option, isEnabled, onChange }: RuleOptionRowProps) {
  const localize = useLocalize();
  const measures = useMeasures();
  const labelId = useId();
  const hintId = useId();

  return (
    <SettingRow
      labelId={labelId}
      label={measures.text(localize(option.label))}
      hint={<span id={hintId}>{measures.text(localize(option.description))}</span>}
    >
      <Switch aria-labelledby={labelId} aria-describedby={hintId} checked={isEnabled} onCheckedChange={onChange} />
    </SettingRow>
  );
}

type RuleOptionsFormProps = { campaignId: string; options: readonly RuleOption[]; settings: RuleOptionSettings };

function RuleOptionsForm({ campaignId, options, settings }: RuleOptionsFormProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const change = useChangeCampaignRuleOptionsMutation();
  const set = new Map(settings.map(({ optionId, isEnabled }) => [optionId, isEnabled]));
  const saved = Object.fromEntries(options.map((option) => [option.id, set.get(option.id) ?? option.default]));
  const [draft, setDraft, markSaved] = useSavedDraft(saved);
  const changes = options.flatMap(({ id }) => {
    const isEnabled = draft[id];
    return isEnabled === undefined || isEnabled === saved[id] ? [] : [{ optionId: id, isEnabled }];
  });

  return (
    <SettingsSection
      title={t`Rule options`}
      description={t`Switches of the rule system for the characters of this campaign.`}
    >
      {options.map((option) => (
        <RuleOptionRow
          key={option.id}
          option={option}
          isEnabled={draft[option.id] ?? saved[option.id]!}
          onChange={(isEnabled) => setDraft((current) => ({ ...current, [option.id]: isEnabled }))}
        />
      ))}
      <SettingsSectionFooter hint={t`Characters keep what they have already chosen.`}>
        <Button
          variant={ButtonVariant.Primary}
          disabled={changes.length === 0}
          isLoading={change.isProcessing}
          onClick={() =>
            void change
              .execute({ input: { id: campaignId, options: changes } })
              .then(markSaved)
              .catch(showError)
          }
        >
          {t`Save rule options`}
        </Button>
      </SettingsSectionFooter>
    </SettingsSection>
  );
}

type RuleOptionsSectionProps = {
  campaignId: string;
  plugin: Parameters<typeof useRulePack>[0];
  settings: RuleOptionSettings;
};

export function RuleOptionsSection({ campaignId, plugin, settings }: RuleOptionsSectionProps) {
  const options = useRulePack(plugin)?.ruleOptions;

  return options?.length ? <RuleOptionsForm campaignId={campaignId} options={options} settings={settings} /> : null;
}
