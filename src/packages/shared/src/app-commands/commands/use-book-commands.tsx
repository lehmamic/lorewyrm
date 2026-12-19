import { useLingui } from '@lingui/react/macro';
import { BookOpen } from 'lucide-react';
import { useMemo } from 'react';
import { useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import { useIsAdministrator } from '../../account/use-is-administrator';
import { useLocale } from '../../i18n/locale-provider';
import { bookPath } from '../../routing/app-path';
import { useActiveContext } from '../../routing/use-active-context';
import {
  type AppCommand,
  AppCommandEffect,
  AppCommandGroup,
  AppCommandSearchKind,
  AppCommandSection,
} from '../app-command';
import { loadReadableBooks } from './load-readable-books';

export function useBookCommands(): AppCommand[] {
  const { t } = useLingui();
  const navigate = useNavigate();
  const isAdministrator = useIsAdministrator();
  const environment = useRelayEnvironment();
  const { locale } = useLocale();
  const { campaignId } = useActiveContext();

  return useMemo(
    () => [
      {
        id: 'book.open',
        title: t`Open book`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <BookOpen aria-hidden />,
        parameters: {
          type: 'object',
          properties: { bookId: { type: 'string', title: t`Book`, minLength: 1 } },
          required: ['bookId'],
        },
        isAvailable: campaignId !== null || isAdministrator,
        run: async ({ bookId }) => {
          await navigate(bookPath(campaignId, bookId));
        },
        search: {
          kind: AppCommandSearchKind.List,
          group: AppCommandGroup.Compendium,
          load: async () => {
            const books =
              campaignId === null && !isAdministrator
                ? []
                : await loadReadableBooks(environment, { campaignId, locale });

            return books.map(({ bookId, name }) => ({
              key: bookId,
              title: name,
              description: t`Book`,
              icon: <BookOpen aria-hidden />,
              parameters: { bookId },
            }));
          },
        },
      },
    ],
    [campaignId, environment, isAdministrator, locale, navigate, t],
  );
}
