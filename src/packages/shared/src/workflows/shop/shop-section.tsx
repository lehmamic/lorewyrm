import { useLingui } from '@lingui/react/macro';
import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { Alert, Button, Heading, HeadingSize, Tone, VisuallyHidden } from '@lorewyrm/design-system';
import { type CharacterDraft, type PluginPack, type Shop, shopOffers, type StepIssue } from '@lorewyrm/plugin-api';

import { useSectionLabel } from '../../compendium/use-section-label';
import { useUndoToast } from '../../feedback/use-undo-toast';
import { LoadStatus } from '../../rule-engine/rule-entries/load-status';
import { OfferStatus, useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { OfferState } from '../offer-state';
import type { WorkflowDraftAction } from '../workflow-draft';
import { isShopIssue } from './purchase-issues';
import { type BoughtItem, PurchaseList } from './purchase-list';
import { purchasesOf, quantityOf, samePurchases } from './purchases';
import { PurchasesNotLoaded } from './purchases-not-loaded';
import { PurchaseActions, ShopBody, ShopHeader, ShopMoney, ShopRoot, ShopToggle } from './shop.styled';
import { ShopCatalogue } from './shop-catalogue';
import type { ShopItem } from './shop-table';
import { moneyText, offerName } from './shop-text';
import { useShopAccount } from './use-shop-account';

type ShopSectionProps = {
  shop: Shop | undefined;
  pack: PluginPack;
  character: CharacterDraft;
  finished: CharacterDraft | null;
  issues: readonly StepIssue[];
  dispatch: (action: WorkflowDraftAction) => void;
  // Nothing is left here that could take the focus.
  onEmptied?: () => void;
};

export function ShopSection(props: ShopSectionProps) {
  const { shop, pack, character, finished, issues, dispatch, onEmptied } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  const sectionLabel = useSectionLabel(pack.entryTypes);
  const undoToast = useUndoToast();
  const find = useFindEntry(pack);
  const { account, findSold, status, retry } = useShopAccount(shop, pack, character);
  const titleId = useId();
  const moneyId = useId();
  const bodyId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const focusAt = useRef<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const offered = useOfferedEntries(pack, shop?.entries);
  const purchases = purchasesOf(character);
  const earlier = purchasesOf(finished);
  const canRestore = !shop && earlier.length > 0 && !samePurchases(purchases, earlier);
  const currentId = (id: string) => find(id)?.id ?? id;
  const current = purchases.map((purchase) => ({ ...purchase, id: currentId(purchase.id) }));

  const items: ShopItem[] = shop
    ? offered.sections.flatMap((section) =>
        section.items.flatMap(({ entry }) =>
          shopOffers(shop, entry).map((offer) => ({
            key: `${entry.id} ${offer.bundle ?? ''}`,
            name: offerName(localize(entry.name), offer, localize),
            entry,
            offer,
            group: section.kind === 'group' ? sectionLabel(section) : null,
            quantity: quantityOf(current, { id: entry.id, bundle: offer.bundle }),
          })),
        ),
      )
    : [];

  const bought: BoughtItem[] = purchases.map((purchase, index) => {
    const { id, bundle, quantity = 1 } = purchase;
    const entry = find(id);
    const sold = findSold(id);
    const offer = shop && sold ? shopOffers(shop, sold).find((one) => one.bundle === bundle) : undefined;
    const name = entry ? localize(entry.name) : id;
    const worth = account?.purchases[index]?.worth ?? null;
    return {
      key: `${id} ${bundle ?? ''}`,
      entryId: id,
      name: offerName(name, { bundle, label: offer?.label }, localize),
      quantity,
      price: shop && worth !== null ? moneyText(shop, worth, localize) : null,
      isNotSold: account !== null && worth === null,
      step: bundle ?? 1,
    };
  });

  const giveBack = (item: BoughtItem, index: number, quantity: number) => {
    const { id, bundle, quantity: before = 1 } = purchases[index]!;
    const at = character.entries.indexOf(purchases[index]!);
    focusAt.current = index;
    dispatch({ type: 'setPurchase', entryId: id, bundle, quantity });
    if (quantity === 0) {
      const { name } = item;
      undoToast({
        title: t`${name} given back`,
        onUndo: () => dispatch({ type: 'addPurchase', entryId: id, bundle, quantity: before, at }),
      });
    }
  };

  // The button that was pressed may be gone, the focus stays at its place in the list.
  useEffect(() => {
    const index = focusAt.current;
    if (index === null) {
      return;
    }
    focusAt.current = null;
    const buttons = [...(rootRef.current?.querySelectorAll<HTMLElement>('[data-give-back]') ?? [])];
    const next = buttons.find((button) => Number(button.dataset.giveBack) >= index) ?? buttons.at(-1);
    const target = next ?? toggleRef.current;
    if (target) {
      target.focus();
    } else {
      onEmptied?.();
    }
  }, [character.entries, onEmptied]);

  const isOffered = shop !== undefined && (items.length > 0 || offered.status === OfferStatus.Failed);
  if (!isOffered && purchases.length === 0 && !canRestore) {
    return null;
  }
  const money = () => {
    if (!shop || !account) {
      return status === LoadStatus.Failed ? t`The money left is unknown` : t`Loading the money left`;
    }
    const amount = moneyText(shop, Math.abs(account.left), localize);
    if (account.left < 0) {
      return t`${amount} short`;
    }
    const budget = moneyText(shop, account.budget, localize);
    return t`${amount} of ${budget} left`;
  };
  const left = money();
  const title = t`Shopping`;

  return (
    <ShopRoot ref={rootRef} aria-labelledby={titleId}>
      {shop ? (
        <ShopHeader>
          <Heading level={3} size={HeadingSize.Small}>
            <ShopToggle
              ref={toggleRef}
              type="button"
              aria-expanded={isOpen}
              aria-controls={bodyId}
              aria-describedby={moneyId}
              onClick={() => setIsOpen(!isOpen)}
            >
              <ChevronDown aria-hidden />
              <span id={titleId}>{title}</span>
            </ShopToggle>
          </Heading>
          {/* Beside the button, its name stays the text on it. */}
          <ShopMoney id={moneyId} $isShort={account !== null && account.left < 0}>
            {left}
          </ShopMoney>
          <VisuallyHidden role="status">{left}</VisuallyHidden>
        </ShopHeader>
      ) : (
        <Heading level={3} size={HeadingSize.Small} id={titleId}>
          {title}
        </Heading>
      )}
      {issues.filter(isShopIssue).map(({ code, message }) => (
        <Alert key={code} tone={Tone.Warning} title={message} />
      ))}
      {shop && status === LoadStatus.Failed && <PurchasesNotLoaded onRetry={retry} />}
      {shop && (
        <ShopBody id={bodyId} hidden={!isOpen}>
          {isOpen && status !== LoadStatus.Failed && (
            <OfferState
              status={account ? offered.status : OfferStatus.Loading}
              isEmpty={items.length === 0}
              onRetry={offered.retry}
            >
              <ShopCatalogue
                shop={shop}
                pack={pack}
                items={items}
                left={account?.left ?? 0}
                onChange={({ entry, offer }, quantity) => {
                  const known = purchases.find((one) => currentId(one.id) === entry.id && one.bundle === offer.bundle);
                  dispatch({ type: 'setPurchase', entryId: known?.id ?? entry.id, bundle: offer.bundle, quantity });
                }}
              />
            </OfferState>
          )}
        </ShopBody>
      )}
      <PurchaseList items={bought} canGiveBack={shop !== undefined || earlier.length === 0} onGiveBack={giveBack} />
      {canRestore && (
        <PurchaseActions>
          <Button
            onClick={() => {
              focusAt.current = 0;
              dispatch({ type: 'restorePurchases', purchases: earlier });
            }}
          >
            {t`Restore the earlier purchases`}
          </Button>
        </PurchaseActions>
      )}
    </ShopRoot>
  );
}
