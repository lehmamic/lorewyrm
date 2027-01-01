import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { Spinner } from '@lorewyrm/design-system';
import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { featuresOfOfferedChoices, useEntryOrigins } from '../../character-sheet/features/use-entry-origin';
import { usedEntries } from '../../character-sheet/sheet-content';
import { type CharacterSheetData, useCharacterSheet } from '../../character-sheet/use-character-sheet';
import { useFindAddition } from '../../characters/additions-context';
import { idsWithOrigins } from '../../features/feature-groups';
import type { OfferedChoice } from '../../features/offered-choices';
import { useMeasures } from '../../measures/use-measures';
import { LoadStatus } from '../../rule-engine/rule-entries/load-status';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { startingMoney } from '../equipment-blocks';
import { characterForWorkflow } from '../local/character-state';
import { PurchasesNotLoaded } from '../shop/purchases-not-loaded';
import { moneyText } from '../shop/shop-text';
import { useShopAccount } from '../shop/use-shop-account';
import { useStepInputs } from '../step-inputs';
import { KeyValues } from '../summary/key-values';
import { newSince, received } from '../summary/received';
import { ReceivedSection } from '../summary/received-section';
import { StepSummary } from '../summary/step-summary';
import { summaryEntryIds } from '../summary/summary-lines';
import type { StepProps } from './step-props';

export function ReviewStep(props: StepProps) {
  const { workflow, steps, step, state, pack, pluginId, sheet, finished, openStep, optionsByStep, offered } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const findAddition = useFindAddition();
  const { character } = state;
  const additionOriginOf = (id: string) => findAddition(id)?.origin;
  const kept = useStepInputs().kept?.choices;
  const context = { workflow, character, pack, find, localize, measures, additionOriginOf, kept };
  const featureOfChoice = featuresOfOfferedChoices(pack, offered, character.choices, find);
  const originsOf = useEntryOrigins({ pack, character, find, localize }, featureOfChoice);
  // With the same inventory, so that only the workflow makes a difference.
  const before = useMemo(() => finished && { ...finished, play: character.play }, [character.play, finished]);
  const beforeSheet = useCharacterSheet(pluginId, before, false);
  const shownSteps = steps.filter(({ kind }) => kind !== 'review');
  useLoadRuleEntries([
    ...(optionsByStep ? summaryEntryIds(shownSteps, optionsByStep, context) : []),
    ...usedEntries(character, sheet, pack.entryViews),
    ...idsWithOrigins(character, find, featureOfChoice),
    ...(before ? usedEntries(before, beforeSheet) : []),
  ]);
  const receivedOf = (of: CharacterDraft, data: CharacterSheetData) =>
    received({ character: of, data, find }, { pack, workflow, localize, originsOf });
  const all = sheet ? receivedOf(character, sheet) : [];
  const isComparable = beforeSheet && !beforeSheet.hasFailed && !sheet?.hasFailed;
  const gained = before && isComparable ? newSince(receivedOf(before, beforeSheet), all) : [];
  const groups = before ? gained : all;
  const startChoices = finished ? characterForWorkflow(finished, workflow).choices : {};
  const isNew = ({ key }: OfferedChoice) =>
    String(character.choices[key]?.options) !== String(startChoices[key]?.options);
  const shop = shownSteps.map((shown) => optionsByStep?.[shown.id]?.options.shop).find(Boolean);
  // The purse holds all coins ever gained, so only a creation gains what the choices do not name
  const money = startingMoney(offered.filter(isNew), character.choices, finished ? [] : shop?.budget);
  const { account, status: purchasesStatus, retry } = useShopAccount(shop, pack, character);
  const moneyLeft =
    shop && account && (account.budget > 0 || account.spent > 0)
      ? { amount: moneyText(shop, Math.abs(account.left), localize), isShort: account.left < 0 }
      : null;
  const receivedIds = new Set(groups.flatMap(({ items }) => items.flatMap(({ entryId }) => entryId ?? [])));

  return (
    <>
      {step.values && <KeyValues keys={step.values} character={character} pack={pack} sheet={sheet} />}
      {shop && purchasesStatus === LoadStatus.Failed && <PurchasesNotLoaded onRetry={retry} />}
      <ReceivedSection
        groups={groups}
        money={money}
        startLevel={character.startLevel}
        moneyLeft={moneyLeft}
        pack={pack}
        find={find}
      />
      {optionsByStep ? (
        shownSteps.map((shown) => (
          <StepSummary
            key={shown.id}
            step={shown}
            options={optionsByStep[shown.id]!}
            context={context}
            receivedIds={receivedIds}
            onChange={() => openStep(shown.id)}
          />
        ))
      ) : (
        <Spinner label={t`Loading your choices`} />
      )}
    </>
  );
}
