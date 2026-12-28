import {
  type CharacterDraft,
  type FindEntry,
  type Shop,
  shopAccount,
  type StepIssue,
  type Workflow,
} from '@lorewyrm/plugin-api';

import { purchasesOf, samePurchases } from './purchases';

const shopIssuePrefix = 'shop-';

// Shown by the shop section of the step, not in the notice of the step.
export const isShopIssue = ({ code }: StepIssue) => code.startsWith(shopIssuePrefix);

export type ShopIssueTexts = {
  short: (shop: Shop, missing: number) => string;
  notSold: (entryId: string, bundle: number | undefined) => string;
  closed: () => string;
};

type Checked = {
  workflow: Pick<Workflow, 'steps'>;
  stepId: string;
  shownStepIds: readonly string[];
  character: CharacterDraft;
  finished: CharacterDraft | null;
  shopOf: (stepId: string, character: CharacterDraft) => Promise<Shop | undefined>;
  resolve: (ids: string[]) => Promise<FindEntry>;
};

// As the server judges purchases when the workflow is finished.
export async function purchaseIssues(
  { workflow, stepId, shownStepIds, character, finished, shopOf, resolve }: Checked,
  texts: ShopIssueTexts,
): Promise<StepIssue[]> {
  const purchases = purchasesOf(character);
  const isUnchanged = samePurchases(purchases, purchasesOf(finished));
  if (purchases.length === 0 && isUnchanged) {
    return [];
  }

  const equipmentIds = workflow.steps
    .filter(({ id, kind }) => kind === 'equipment' && shownStepIds.includes(id))
    .map(({ id }) => id);
  const shop = equipmentIds.includes(stepId) ? await shopOf(stepId, character) : undefined;
  if (!shop) {
    // Without an equipment step the last step names the problem, usually the overview.
    if (isUnchanged || stepId !== (equipmentIds[0] ?? shownStepIds.at(-1))) {
      return [];
    }
    const others = await Promise.all(equipmentIds.slice(1).map((id) => shopOf(id, character)));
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
      message: texts.notSold(id, bundle),
    }));
  const short =
    account.left < 0 ? [{ code: `${shopIssuePrefix}money`, message: texts.short(shop, -account.left) }] : [];
  return [...notSold, ...short];
}
