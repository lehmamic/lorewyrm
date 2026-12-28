import { useLingui } from '@lingui/react/macro';
import { CircleCheck, Eye, EyeOff } from 'lucide-react';
import { useMemo } from 'react';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { ArticleStatus } from './article-status';
import type { ArticleStatusChange } from './use-article-status-change';

type ArticleStatusCommandsOptions = {
  status: string;
  isAvailable: boolean;
  change: ArticleStatusChange['change'];
};

export function useArticleStatusCommands({ status, isAvailable, change }: ArticleStatusCommandsOptions) {
  const { t } = useLingui();
  const isPublished = status === ArticleStatus.Published;
  const isReady = status === ArticleStatus.Ready;

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'article.publish',
        title: t`Publish article`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Change,
        icon: <Eye aria-hidden />,
        parameters: noParameters,
        isAvailable: isAvailable && !isPublished,
        run: () => change(ArticleStatus.Published),
      },
      {
        id: 'article.markReady',
        title: t`Mark article as ready`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Change,
        icon: <CircleCheck aria-hidden />,
        parameters: noParameters,
        isAvailable: isAvailable && !isReady && !isPublished,
        run: () => change(ArticleStatus.Ready),
      },
      {
        id: 'article.unpublish',
        title: t`Hide article from players`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Change,
        icon: <EyeOff aria-hidden />,
        parameters: noParameters,
        isAvailable: isAvailable && isPublished,
        run: () => change(ArticleStatus.Ready),
      },
    ],
    [change, isAvailable, isPublished, isReady, t],
  );
  useRegisterAppCommands(commands);
}
