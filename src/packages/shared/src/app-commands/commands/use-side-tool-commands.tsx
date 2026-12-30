import { useLingui } from '@lingui/react/macro';
import { PanelRightClose } from 'lucide-react';
import { useMemo } from 'react';

import { shortcutText } from '../../platform/shortcut';
import { useSideTools } from '../../side-tools/side-tools-context';
import { type AppCommand, AppCommandEffect, AppCommandOrigin, AppCommandSection, noParameters } from '../app-command';

export function useSideToolCommands(): AppCommand[] {
  const { i18n, t } = useLingui();
  const { tools, shown, openTool, close } = useSideTools();
  const isOpen = shown !== null;

  return useMemo(
    () => [
      ...tools.map(({ id, icon, title, shortcut }) => {
        const name = i18n._(title);

        return {
          id: `sideTool.${id}`,
          title: t`Open tool: ${name}`,
          section: AppCommandSection.GoTo,
          effect: AppCommandEffect.Show,
          icon,
          shortcut: shortcut && shortcutText(shortcut),
          parameters: noParameters,
          isAvailable: true,
          run: (_: unknown, origin: AppCommandOrigin) =>
            openTool(id, { keepsFocus: origin === AppCommandOrigin.Agent }),
        };
      }),
      {
        id: 'sideTool.close',
        title: t`Close the tool panel`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <PanelRightClose aria-hidden />,
        parameters: noParameters,
        isAvailable: isOpen,
        run: () => close(),
      },
    ],
    [close, i18n, isOpen, openTool, t, tools],
  );
}
