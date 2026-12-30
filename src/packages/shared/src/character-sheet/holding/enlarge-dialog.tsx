import { useLingui } from '@lingui/react/macro';
import { Maximize2 } from 'lucide-react';
import { useId } from 'react';

import { DescriptionList, DescriptionListLayout } from '@lorewyrm/design-system';
import type { FacilitySize, HeldFacility, Holding } from '@lorewyrm/plugin-api';

import { RecipeResult } from '../crafting/crafting.styled';
import { purseOf } from '../purse-patches';
import { missingLineIds, RequirementLines } from '../requirement-lines';
import type { ItemsContent } from '../sheet-content';
import { CostFacts, missingMoney } from './facility-dialog';
import { HoldingDialog } from './holding-dialog';
import { enlargeFacility } from './holding-patches';
import { useChange } from './use-change';
import type { HoldingTexts } from './use-holding-texts';

type EnlargeDialogProps = {
  holding: Holding;
  content: ItemsContent;
  texts: HoldingTexts;
  id: string;
  facility: HeldFacility;
  size: FacilitySize;
  onClose: () => void;
  onReturnFocus: () => void;
};

export function EnlargeDialog(props: EnlargeDialogProps) {
  const { holding, content: current, texts, id, facility, size, onClose, onReturnFocus } = props;
  const { t } = useLingui();
  const lineId = useId();
  const { content, isSaving, isFrozen, run } = useChange(current, onClose);
  const purse = purseOf(holding, content);
  const name = texts.entryName(facility.entry);
  const sizeName = texts.text(size.name);
  const lines = size.enlarge ? missingMoney(holding, purse, size.enlarge.cost, texts) : [];

  return (
    <HoldingDialog
      title={t`Enlarge ${name}`}
      description={t`The new size is ${sizeName}. The facility can be used while it is enlarged.`}
      action={{
        label: t`Enlarge`,
        icon: <Maximize2 aria-hidden />,
        isLoading: isSaving,
        describedBy: missingLineIds(lines, lineId),
        run:
          lines.length === 0 && !isFrozen
            ? () => run(t`Enlarging ${name}`, enlargeFacility(holding, content, id, size))
            : null,
      }}
      onClose={onClose}
      onReturnFocus={onReturnFocus}
    >
      {size.enlarge && (
        <RecipeResult>
          <RequirementLines lines={lines} idPrefix={lineId} />
          <DescriptionList layout={DescriptionListLayout.Inline}>
            <CostFacts size={size.enlarge} purse={purse} texts={texts} />
          </DescriptionList>
        </RecipeResult>
      )}
    </HoldingDialog>
  );
}
