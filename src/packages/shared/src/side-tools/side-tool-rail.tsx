import { useLingui } from '@lingui/react/macro';

import { ToolRail, ToolRailButton } from '@lorewyrm/design-system';

import { ariaShortcut, shortcutText } from '../platform/shortcut';
import { sideToolButtonId, sideToolPanelId } from './side-tool-elements';
import { useSideTools } from './side-tools-context';

export function SideToolButtons() {
  const { i18n } = useLingui();
  const { tools, shown, isSheet, openTool, close } = useSideTools();

  return tools.map(({ id, icon, title, shortcut }) => {
    const isActive = shown?.toolId === id;

    return (
      <ToolRailButton
        key={id}
        id={sideToolButtonId(id)}
        label={i18n._(title)}
        icon={icon}
        shortcut={shortcut && shortcutText(shortcut)}
        aria-keyshortcuts={shortcut && ariaShortcut(shortcut)}
        active={isActive}
        tooltipSide={isSheet ? 'bottom' : 'left'}
        aria-pressed={isSheet ? isActive : undefined}
        aria-expanded={isSheet ? undefined : isActive}
        aria-controls={isActive && !isSheet ? sideToolPanelId : undefined}
        onClick={() => (isActive ? !isSheet && close() : openTool(id))}
      />
    );
  });
}

export function SideToolRail() {
  const { t } = useLingui();
  const { tools, isSheet } = useSideTools();

  return (
    !isSheet &&
    tools.length > 0 && (
      <ToolRail label={t`Tools`}>
        <SideToolButtons />
      </ToolRail>
    )
  );
}
