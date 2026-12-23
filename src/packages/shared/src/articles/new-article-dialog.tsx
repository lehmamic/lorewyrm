import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useState } from 'react';

import {
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Input,
  Select,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { ArticleCategory } from './article-category';
import type { ArticleListItem } from './article-list-item';
import { ArticleReferenceField } from './article-reference-field';
import type { ArticleScope } from './article-scope';
import { NewArticleForm } from './new-article-dialog.styled';
import { useCategoryOptions } from './use-category-options';
import { useCreateArticleInScope } from './use-create-article-in-scope';

export type NewArticleDialogProps = {
  scope: ArticleScope;
  parents: readonly ArticleListItem[];
  parentId: string | null;
  category?: ArticleCategory;
  onOpenChange: (open: boolean) => void;
  onCreated: (article: ArticleListItem) => void;
};

export function NewArticleDialog({
  scope,
  parents,
  parentId,
  category: initialCategory = ArticleCategory.General,
  onOpenChange,
  onCreated,
}: NewArticleDialogProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const categoryOptions = useCategoryOptions(scope);
  const { create, isProcessing } = useCreateArticleInScope(scope);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(initialCategory);
  const [parent, setParent] = useState<string | null>(parentId);

  const title =
    initialCategory === ArticleCategory.Scene
      ? t`New scene`
      : initialCategory === ArticleCategory.Plot
        ? t`New plot`
        : t`New article`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    try {
      onCreated(await create(name, category, parent));
    } catch (error) {
      showError(error);
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t`Close`} aria-describedby={undefined}>
        <NewArticleForm onSubmit={(event) => void submit(event)}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <Field label={t`Name`} required>
              <Input value={name} onChange={(event) => setName(event.target.value)} required autoFocus />
            </Field>
            <Field label={t`Category`}>
              <Select options={categoryOptions} value={category} onValueChange={setCategory} />
            </Field>
            <Field label={t`Belongs to`}>
              <ArticleReferenceField value={parent} onChange={setParent} candidates={parents} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant={ButtonVariant.Ghost} onClick={() => onOpenChange(false)}>
              {t`Cancel`}
            </Button>
            <Button type="submit" variant={ButtonVariant.Primary} disabled={isProcessing || name.trim() === ''}>
              {t`Create article`}
            </Button>
          </DialogFooter>
        </NewArticleForm>
      </DialogContent>
    </Dialog>
  );
}
