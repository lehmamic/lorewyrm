import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import {
  Button,
  ButtonVariant,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  Text,
  toast,
  Tone,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import type { ruleSystemUpgradeSection_campaign$key } from './__generated__/ruleSystemUpgradeSection_campaign.graphql';
import { useConfirmRuleSystemUpgradeMutation } from './use-confirm-rule-system-upgrade-mutation';

export function RuleSystemUpgradeSection({
  campaign: campaignRef,
}: {
  campaign: ruleSystemUpgradeSection_campaign$key;
}) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const confirm = useConfirmRuleSystemUpgradeMutation();
  const { id, ruleSystem, ruleSystemMajor, pendingRuleSystemUpgrade } = useFragment(
    graphql`
      fragment ruleSystemUpgradeSection_campaign on Campaign {
        id
        ruleSystem {
          name
        }
        ruleSystemMajor
        pendingRuleSystemUpgrade {
          fromVersion
          toVersion
        }
      }
    `,
    campaignRef,
  );

  if (!pendingRuleSystemUpgrade) {
    return null;
  }

  const system = ruleSystem.name;
  const from = pendingRuleSystemUpgrade.fromVersion ?? String(ruleSystemMajor);
  const to = pendingRuleSystemUpgrade.toVersion;

  return (
    <SettingsSection
      title={t`New version of the rules`}
      description={t`${system} ${to} is available. This campaign still plays with version ${from}.`}
    >
      <SettingsSectionBody>
        <Text>
          {t`When you change, all characters and stat blocks of this campaign are converted in the background. What cannot be converted keeps its values and stays playable. You cannot go back yourself, only an administrator can take the conversion back within 30 days.`}
        </Text>
      </SettingsSectionBody>
      <SettingsSectionFooter hint={t`Until then everything stays as it is.`}>
        <Button
          variant={ButtonVariant.Primary}
          isLoading={confirm.isProcessing}
          onClick={() =>
            void confirm
              .execute({ campaignId: id })
              .then(() => toast({ title: t`This campaign now plays with version ${to}`, tone: Tone.Success }))
              .catch(showError)
          }
        >
          {t`Change to version ${to}`}
        </Button>
      </SettingsSectionFooter>
    </SettingsSection>
  );
}
