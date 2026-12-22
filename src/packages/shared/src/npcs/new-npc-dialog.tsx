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
} from '@lorewyrm/design-system';

import { ArticleCategory } from '../articles/article-category';
import { articleNameMaximumLength } from '../articles/article-editor';
import type { ArticleScope } from '../articles/article-scope';
import { NewArticleForm } from '../articles/new-article-dialog.styled';
import { useCreateArticleInScope } from '../articles/use-create-article-in-scope';
import { useErrorToast } from '../feedback/use-error-toast';

export type NewNpcDialogProps = {
  scope: ArticleScope;
  onOpenChange: (open: boolean) => void;
  onCreated: (articleId: string) => void;
};

export function NewNpcDialog({ scope, onOpenChange, onCreated }: NewNpcDialogProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const { create, isProcessing } = useCreateArticleInScope(scope);
  const [name, setName] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    try {
      onCreated((await create(name, ArticleCategory.Person)).id);
    } catch (error) {
      showError(error);
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t`Close`} aria-describedby={undefined}>
        <NewArticleForm onSubmit={(event) => void submit(event)}>
          <DialogHeader>
            <DialogTitle>{t`New NPC`}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <Field label={t`Name`} required>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={articleNameMaximumLength}
                required
                autoFocus
              />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant={ButtonVariant.Ghost} onClick={() => onOpenChange(false)}>
              {t`Cancel`}
            </Button>
            <Button type="submit" variant={ButtonVariant.Primary} disabled={isProcessing || name.trim() === ''}>
              {t`Create NPC`}
            </Button>
          </DialogFooter>
        </NewArticleForm>
      </DialogContent>
    </Dialog>
  );
}
