import { msg } from '@lingui/core/macro';
import { BookMarked, ScanSearch } from 'lucide-react';

import { CompendiumTool } from './compendium/compendium-tool';
import { DetailsTool } from './details/details-tool';
import type { SideTool } from './side-tool';
import { SideToolId } from './side-tool-id';

export const coreSideTools: readonly SideTool[] = [
  {
    id: SideToolId.Compendium,
    icon: <BookMarked aria-hidden />,
    title: msg`Compendium`,
    Content: CompendiumTool,
  },
  {
    id: SideToolId.Details,
    icon: <ScanSearch aria-hidden />,
    title: msg`Details`,
    Content: DetailsTool,
  },
];
