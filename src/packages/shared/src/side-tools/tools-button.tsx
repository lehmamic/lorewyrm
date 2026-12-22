import { useLingui } from '@lingui/react/macro';
import { PanelBottomOpen } from 'lucide-react';

import { IconButton } from '@lorewyrm/design-system';

import { useSideTools } from './side-tools-context';

export function ToolsButton() {
  const { t } = useLingui();
  const { tools, state, shown, isSheet, openTool } = useSideTools();
  const tool = tools.find(({ id }) => id === state.view?.toolId) ?? tools[0];

  return (
    isSheet &&
    tool && (
      <IconButton
        label={t`Tools`}
        icon={<PanelBottomOpen aria-hidden />}
        aria-haspopup="dialog"
        aria-expanded={shown !== null}
        onClick={() => openTool(tool.id)}
      />
    )
  );
}
