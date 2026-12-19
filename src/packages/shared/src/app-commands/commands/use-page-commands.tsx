import { useLingui } from '@lingui/react/macro';
import { LocateFixed, MessageSquare } from 'lucide-react';
import { useMemo } from 'react';

import { highlightElement, toast } from '@dm-tool/design-system';

import { findPageSections } from '../../app-steering/find-page-sections';
import {
  type AppCommand,
  AppCommandEffect,
  AppCommandGroup,
  AppCommandOrigin,
  AppCommandSearchKind,
  AppCommandSection,
} from '../app-command';
import { AppCommandError, AppCommandErrorKind } from '../app-command-error';

const maximumMessageLength = 500;
const messageDuration = 10_000;

export function usePageCommands(): AppCommand[] {
  const { t } = useLingui();

  return useMemo(
    (): AppCommand[] => [
      {
        id: 'page.highlight',
        title: t`Go to section`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <LocateFixed aria-hidden />,
        parameters: {
          type: 'object',
          properties: { section: { type: 'string', title: t`Section`, minLength: 1 } },
          required: ['section'],
        },
        isAvailable: true,
        run: ({ section }) => {
          const found = findPageSections().find(({ key }) => key === section);
          if (!found) {
            throw new AppCommandError(AppCommandErrorKind.InvalidParameters, 'This section is not on the page.');
          }
          highlightElement(found.element);
        },
        search: {
          kind: AppCommandSearchKind.List,
          group: AppCommandGroup.Page,
          load: () =>
            Promise.resolve(
              findPageSections().map(({ key, title }) => ({
                key,
                title,
                description: t`On this page`,
                icon: <LocateFixed aria-hidden />,
                parameters: { section: key },
              })),
            ),
        },
      },
      {
        id: 'page.message',
        title: t`Show message`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <MessageSquare aria-hidden />,
        parameters: {
          type: 'object',
          properties: {
            text: { type: 'string', title: t`Message`, minLength: 1, maxLength: maximumMessageLength },
          },
          required: ['text'],
        },
        isAvailable: true,
        run: ({ text }, origin) => {
          toast({
            title: text,
            description: origin === AppCommandOrigin.Agent ? t`Message of the agent` : undefined,
            duration: messageDuration,
          });
        },
      },
    ],
    [t],
  );
}
