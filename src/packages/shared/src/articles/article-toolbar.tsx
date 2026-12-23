import { useLingui } from '@lingui/react/macro';
import { FilePlus2, Pencil, Trash2 } from 'lucide-react';

import { Button, ButtonVariant, ControlSize } from '@lorewyrm/design-system';

import { ArticleActions } from './article-view.styled';

export type ArticleToolbarProps = {
  isDeleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onCreateChild: () => void;
};

export function ArticleToolbar({ isDeleting, onEdit, onDelete, onCreateChild }: ArticleToolbarProps) {
  const { t } = useLingui();

  return (
    <ArticleActions>
      <Button
        size={ControlSize.Small}
        variant={ButtonVariant.Primary}
        iconStart={<Pencil aria-hidden />}
        onClick={onEdit}
      >
        {t`Edit`}
      </Button>
      <Button size={ControlSize.Small} iconStart={<FilePlus2 aria-hidden />} onClick={onCreateChild}>
        {t`New sub-article`}
      </Button>
      <Button
        size={ControlSize.Small}
        variant={ButtonVariant.Ghost}
        iconStart={<Trash2 aria-hidden />}
        onClick={onDelete}
        disabled={isDeleting}
      >
        {t`Delete`}
      </Button>
    </ArticleActions>
  );
}
