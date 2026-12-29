import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';
import { useMemo } from 'react';

import { type AppCommand, AppCommandEffect, AppCommandSection } from '../app-commands/app-command';
import { AppCommandError, AppCommandErrorKind } from '../app-commands/app-command-error';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { isLocale, locales } from '../i18n/locale';
import { uuidOfGlobalId } from '../relay/uuid-of-global-id';
import { type ArticleEditRequest, articleNameMaximumLength } from './article-editor';

type ArticleEditCommandOptions = {
  articleId: string;
  isAvailable: boolean;
  onEdit: (request: ArticleEditRequest) => void;
};

export function useArticleEditCommand({ articleId, isAvailable, onEdit }: ArticleEditCommandOptions) {
  const { t } = useLingui();

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'article.edit',
        title: t`Edit article`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <Pencil aria-hidden />,
        parameters: {
          type: 'object',
          properties: {
            articleId: { type: 'string', title: t`Article` },
            language: { type: 'string', title: t`Language`, enum: locales },
            name: { type: 'string', title: t`Name`, minLength: 1, maxLength: articleNameMaximumLength },
            summary: { type: 'string', title: t`Short description` },
            content: { type: 'string', title: t`Content` },
          },
          required: [],
        },
        isAvailable,
        run: ({ articleId: expectedId, language, ...texts }) => {
          if (expectedId !== undefined && expectedId !== articleId && expectedId !== uuidOfGlobalId(articleId)) {
            throw new AppCommandError(
              AppCommandErrorKind.InvalidParameters,
              'Another article is open. Open the article of the draft first.',
            );
          }
          if (language !== undefined && !isLocale(language)) {
            throw new AppCommandError(
              AppCommandErrorKind.InvalidParameters,
              `The language has to be one of ${locales.join(', ')}.`,
            );
          }
          onEdit({ language, ...texts });
        },
      },
    ],
    [articleId, isAvailable, onEdit, t],
  );
  useRegisterAppCommands(commands);
}
