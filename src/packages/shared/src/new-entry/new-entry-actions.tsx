import { useLingui } from '@lingui/react/macro';

import { Button, ButtonVariant } from '@lorewyrm/design-system';

import { StyledNewEntryActions } from './new-entry-form.styled';

type NewEntryActionsProps = { isProcessing: boolean; onCancel: () => void };

export function NewEntryActions({ isProcessing, onCancel }: NewEntryActionsProps) {
  const { t } = useLingui();

  return (
    <StyledNewEntryActions>
      <Button type="submit" variant={ButtonVariant.Primary} isLoading={isProcessing}>
        {t`Create`}
      </Button>
      <Button variant={ButtonVariant.Ghost} disabled={isProcessing} onClick={onCancel}>
        {t`Cancel`}
      </Button>
    </StyledNewEntryActions>
  );
}
