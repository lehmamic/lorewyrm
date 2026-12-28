import {
  type CharacterDraft,
  type FindEntry,
  type LocalizedText,
  type Shop,
  shopAccount,
  type StepIssue,
  type Workflow,
  type WorkflowStep,
} from '@lorewyrm/plugin-api';

import { purchasesOf, samePurchases } from './purchases';

export const shopIssuePrefix = 'shop-';

export type ShopIssueTexts = {
  short: (shop: Shop, missing: number) => string;
  notSold: (name: LocalizedText | string, bundle: number | undefined) => string;
  closed: () => string;
};

type Checked = {
  workflow: Pick<Workflow, 'steps'>;
  stepId: string;
  character: CharacterDraft;
  finished: CharacterDraft | null;
  shopOf: (stepId: string, character: CharacterDraft) => Promise<Shop | undefined>;
  resolve: (ids: string[]) => Promise<FindEntry>;
};

const isEquipment = ({ kind }: WorkflowStep) => kind === 'equipment';

// As the server judges purchases when the workflow is finished.
export async function purchaseIssues(
  { workflow, stepId, character, finished, shopOf, resolve }: Checked,
  texts: ShopIssueTexts,
): Promise<StepIssue[]> {
  const equipmentSteps = workflow.steps.filter(isEquipment);
  const purchases = purchasesOf(character);
  const isUnchanged = samePurchases(purchases, purchasesOf(finished));
  if (!equipmentSteps.some(({ id }) => id === stepId) || (purchases.length === 0 && isUnchanged)) {
    return [];
  }

  const shop = await shopOf(stepId, character);
  if (!shop) {
    if (isUnchanged || equipmentSteps[0]!.id !== stepId) {
      return [];
    }
    const others = await Promise.all(equipmentSteps.slice(1).map(({ id }) => shopOf(id, character)));
    return others.some(Boolean) ? [] : [{ code: `${shopIssuePrefix}closed`, message: texts.closed() }];
  }

  // A price that rose later must not block another change of a finished character.
  if (isUnchanged && finished) {
    const before = await shopOf(stepId, finished);
    if (before && shopAccount(shop, character, () => null).budget >= shopAccount(before, finished, () => null).budget) {
      return [];
    }
  }

  const find = await resolve(purchases.map(({ id }) => id));
  const account = shopAccount(shop, character, find);
  const notSold = account.purchases
    .filter(({ worth }) => worth === null)
    .map(({ entry: { id, bundle } }) => ({
      code: `${shopIssuePrefix}not-sold:${id}:${bundle ?? ''}`,
      message: texts.notSold(find(id)?.name ?? id, bundle),
    }));
  const short =
    account.left < 0 ? [{ code: `${shopIssuePrefix}money`, message: texts.short(shop, -account.left) }] : [];
  return [...notSold, ...short];
}
