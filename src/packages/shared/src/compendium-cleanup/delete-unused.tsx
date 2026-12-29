import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  Button,
  type ButtonProps,
  ButtonVariant,
  ControlSize,
  SettingsSectionFooter,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';

import { AboveRowAction, OneLine } from './delete-unused.styled';

type OnDelete = () => Promise<unknown>;

export function DeleteButton({
  onDelete,
  ...props
}: Pick<ButtonProps, 'children' | 'size' | 'variant' | 'aria-label'> & { onDelete: OnDelete }) {
  const [isDeleting, setIsDeleting] = useState(false);

  return (
    <Button
      {...props}
      iconStart={<Trash2 aria-hidden />}
      isLoading={isDeleting}
      onClick={() => {
        setIsDeleting(true);
        void onDelete().finally(() => setIsDeleting(false));
      }}
    />
  );
}

type DeleteUnusedCellProps = { name: string; isUsed: boolean; onDelete: OnDelete };

export function DeleteUnusedCell({ name, isUsed, onDelete }: DeleteUnusedCellProps) {
  const { t } = useLingui();

  if (isUsed) {
    return (
      <OneLine>
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`In use`}
        </Text>
      </OneLine>
    );
  }

  return (
    <AboveRowAction>
      <DeleteButton size={ControlSize.Small} aria-label={t`Delete ${name}`} onDelete={onDelete}>
        {t`Delete`}
      </DeleteButton>
    </AboveRowAction>
  );
}

type DeleteAllUnusedFooterProps = { count: number; label: string; onDelete: OnDelete };

export function DeleteAllUnusedFooter({ count, label, onDelete }: DeleteAllUnusedFooterProps) {
  const { t } = useLingui();

  if (count === 0) {
    return null;
  }

  return (
    <SettingsSectionFooter
      hint={t`${plural(count, { one: 'Nothing uses # of them.', other: 'Nothing uses # of them.' })}`}
    >
      <DeleteButton size={ControlSize.Small} variant={ButtonVariant.Destructive} onDelete={onDelete}>
        {label}
      </DeleteButton>
    </SettingsSectionFooter>
  );
}
