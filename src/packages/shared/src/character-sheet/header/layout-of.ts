import type { HeaderBlock, HeaderColumn, HeaderLayout, SheetHeader, Slug } from '@lorewyrm/plugin-api';

export type HeadPart = Extract<HeaderBlock, { part: string }>['part'];

const nameColumn: HeaderColumn = { id: 'app.name', width: 'wide', blocks: [{ part: 'name' }] };

const sectionBlock = (id: Slug | undefined): HeaderBlock[] => (id ? [{ section: id }] : []);

function defaultLayout({ identity, progress, hitPoints, core = [] }: SheetHeader): HeaderLayout {
  const lead: HeaderColumn = {
    id: 'app.lead',
    width: 'wide',
    blocks: [
      { part: 'avatar' },
      { part: 'name' },
      ...sectionBlock(identity),
      { part: 'status' },
      ...sectionBlock(progress),
      { part: 'rests' },
    ],
  };
  const card: HeaderColumn[] = hitPoints ? [{ id: 'app.hit-points', blocks: [{ part: 'hitPoints' }] }] : [];
  const values = core.map((section): HeaderColumn => ({ id: `app.core.${section}`, blocks: [{ section }] }));

  return { rows: [{ columns: [lead, ...card] }, ...(values.length > 0 ? [{ columns: values }] : [])] };
}

export function layoutOf(header: SheetHeader): HeaderLayout {
  const layout = header.layout ?? defaultLayout(header);
  const isNamed = layout.rows.some(({ columns }) =>
    columns.some(({ blocks }) => blocks.some((block) => 'part' in block && block.part === 'name')),
  );

  return isNamed
    ? layout
    : {
        rows: [{ columns: [nameColumn] }, ...layout.rows],
        compact: layout.compact && [nameColumn.id, ...layout.compact],
      };
}
