import type { HeaderLayout } from '@lorewyrm/plugin-api';

export const fallbackHeadLayout: HeaderLayout = {
  rows: [
    {
      columns: [{ id: 'app.lead', width: 'wide', blocks: [{ part: 'avatar' }, { part: 'name' }, { part: 'status' }] }],
    },
  ],
};
