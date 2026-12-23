import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { Alert, Button, toast, Tone } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import type { characterUpgradeAlert_character$key } from './__generated__/characterUpgradeAlert_character.graphql';
import { useConfirmCharacterRuleSystemUpgradeMutation } from './use-confirm-character-rule-system-upgrade-mutation';

export function CharacterUpgradeAlert({ character: characterRef }: { character: characterUpgradeAlert_character$key }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const confirm = useConfirmCharacterRuleSystemUpgradeMutation();
  const { id, viewerIsOwner, currentCampaign, ruleSystem, pendingRuleSystemUpgrade } = useFragment(
    graphql`
      fragment characterUpgradeAlert_character on Character {
        id
        viewerIsOwner
        currentCampaign {
          campaignId
        }
        ruleSystem {
          name
        }
        pendingRuleSystemUpgrade {
          toVersion
        }
      }
    `,
    characterRef,
  );

  if (!pendingRuleSystemUpgrade || !viewerIsOwner || currentCampaign) {
    return null;
  }

  const system = ruleSystem.name;
  const version = pendingRuleSystemUpgrade.toVersion;

  return (
    <Alert
      tone={Tone.Info}
      title={t`${system} ${version} is available`}
      description={t`This character still uses the former version of the rules, and it stays like that until you change. The change converts the character. You cannot go back yourself.`}
      action={
        <Button
          isLoading={confirm.isProcessing}
          onClick={() =>
            void confirm
              .execute({ id, locale })
              .then(({ confirmCharacterRuleSystemUpgrade: { character } }) => {
                if (!character?.migrationHold) {
                  toast({ title: t`The character now uses version ${version}`, tone: Tone.Success });
                }
              })
              .catch(showError)
          }
        >
          {t`Change to version ${version}`}
        </Button>
      }
    />
  );
}
