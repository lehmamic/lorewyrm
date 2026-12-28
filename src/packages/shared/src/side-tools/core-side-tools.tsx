import { msg } from '@lingui/core/macro';
import { BookMarked, Library, ScanSearch } from 'lucide-react';

import { BooksTool } from './books/books-tool';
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
    id: SideToolId.Books,
    icon: <Library aria-hidden />,
    title: msg`Books`,
    Content: BooksTool,
  },
  {
    id: SideToolId.Details,
    icon: <ScanSearch aria-hidden />,
    title: msg`Details`,
    Content: DetailsTool,
  },
];
