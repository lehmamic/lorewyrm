import { useLingui } from '@lingui/react/macro';
import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { Alert, Heading, HeadingSize, Tone, VisuallyHidden } from '@lorewyrm/design-system';
import {
  type CharacterDraft,
  type PluginPack,
  type Shop,
  shopAccount,
  shopOffers,
  type StepIssue,
} from '@lorewyrm/plugin-api';

import { useSectionLabel } from '../../compendium/use-section-label';
import { useUndoToast } from '../../feedback/use-undo-toast';
import { LoadStatus } from '../../rule-engine/rule-entries/load-status';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { OfferStatus, useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useLocalize } from '../../rule-engine/use-localize';
import { OfferState } from '../offer-state';
import type { WorkflowDraftAction } from '../workflow-draft';
import { shopIssuePrefix } from './purchase-issues';
import { type BoughtItem, PurchaseList } from './purchase-list';
import { purchasesOf, quantityOf } from './purchases';
import { ShopBody, ShopHeader, ShopMoney, ShopRoot, ShopToggle } from './shop.styled';
import { ShopCatalogue } from './shop-catalogue';
import type { ShopItem } from './shop-table';
import { moneyText, offerName } from './shop-text';
import { useSoldFind } from './use-sold-find';

type ShopSectionProps = {
  shop: Shop | undefined;
  pack: PluginPack;
  character: CharacterDraft;
  finished: CharacterDraft | null;
  issues: readonly StepIssue[];
  dispatch: (action: WorkflowDraftAction) => void;
};

export function ShopSection({ shop, pack, character, finished, issues, dispatch }: ShopSectionProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const sectionLabel = useSectionLabel(pack.entryTypes);
  const undoToast = useUndoToast();
  const find = useSoldFind(pack);
  const titleId = useId();
  const moneyId = useId();
  const bodyId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const focusAt = useRef<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const offered = useOfferedEntries(pack, shop?.entries);
  const purchases = purchasesOf(character);
  const loaded = useLoadRuleEntries(purchases.map(({ id }) => id));
  const account = shop && shopAccount(shop, character, find);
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
    const offer = shop && entry ? shopOffers(shop, entry).find((one) => one.bundle === bundle) : undefined;
    const name = entry ? localize(entry.name) : id;
    const worth = account?.purchases[index]?.worth ?? null;
    return {
      key: `${id} ${bundle ?? ''}`,
      entryId: id,
      name: offerName(name, { bundle, label: offer?.label }, localize),
      quantity,
      price: shop && worth !== null ? moneyText(shop, worth, localize) : null,
      isNotSold: shop !== undefined && loaded === LoadStatus.Ready && worth === null,
      step: bundle ?? 1,
      // Without a shop only what was bought since the last workflow can go.
      keeps: shop ? 0 : quantityOf(purchasesOf(finished), purchase),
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
        onUndo: () => dispatch({ type: 'setPurchase', entryId: id, bundle, quantity: before, at }),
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
    (next ?? toggleRef.current)?.focus();
  }, [character.entries]);

  const isOffered = shop !== undefined && (items.length > 0 || offered.status === OfferStatus.Failed);
  if (!isOffered && purchases.length === 0) {
    return null;
  }
  const money = () => {
    if (!shop || !account) {
      return '';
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
          <ShopMoney id={moneyId} $isShort={account!.left < 0}>
            {left}
          </ShopMoney>
          <VisuallyHidden role="status">{left}</VisuallyHidden>
        </ShopHeader>
      ) : (
        <Heading level={3} size={HeadingSize.Small} id={titleId}>
          {title}
        </Heading>
      )}
      {issues
        .filter(({ code }) => code.startsWith(shopIssuePrefix))
        .map(({ code, message }) => (
          <Alert key={code} tone={Tone.Warning} title={message} />
        ))}
      {shop && (
        <ShopBody id={bodyId} hidden={!isOpen}>
          {isOpen && (
            <OfferState status={offered.status} isEmpty={items.length === 0} onRetry={offered.retry}>
              <ShopCatalogue
                shop={shop}
                pack={pack}
                items={items}
                left={account!.left}
                onChange={({ entry, offer }, quantity) => {
                  const known = purchases.find((one) => currentId(one.id) === entry.id && one.bundle === offer.bundle);
                  dispatch({ type: 'setPurchase', entryId: known?.id ?? entry.id, bundle: offer.bundle, quantity });
                }}
              />
            </OfferState>
          )}
        </ShopBody>
      )}
      <PurchaseList items={bought} onGiveBack={giveBack} />
    </ShopRoot>
  );
}
