import { useLingui } from '@lingui/react/macro';
import { Check, Undo2 } from 'lucide-react';
import { useMemo } from 'react';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import type { ArticlePlayedChange } from './use-article-played-change';

type ArticlePlayedCommandsOptions = {
  id: string;
  isPlayed: boolean | null;
  isAvailable: boolean;
  change: ArticlePlayedChange['change'];
};

export function useArticlePlayedCommands({ id, isPlayed, isAvailable, change }: ArticlePlayedCommandsOptions) {
  const { t } = useLingui();

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'article.mark-played',
        title: t`Mark as played`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Change,
        icon: <Check aria-hidden />,
        parameters: noParameters,
        isAvailable: isAvailable && isPlayed === false,
        run: () => change(id, true),
      },
      {
        id: 'article.mark-not-played',
        title: t`Mark as not played`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Change,
        icon: <Undo2 aria-hidden />,
        parameters: noParameters,
        isAvailable: isAvailable && isPlayed === true,
        run: () => change(id, false),
      },
    ],
    [change, id, isAvailable, isPlayed, t],
  );
  useRegisterAppCommands(commands);
}
