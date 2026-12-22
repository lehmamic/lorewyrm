import { describe, expect, it } from 'vitest';

import { readSideTool, writeSideTool } from './side-tool-url';

const toolIds = ['compendium', 'details'];
const read = (search: string) => readSideTool(new URLSearchParams(search), toolIds);

describe('side tool in the URL', () => {
  it('reads the tool and the entry', () => {
    expect(read('tool=details&entry=article:vex')).toEqual({ toolId: 'details', entry: 'article:vex' });
    expect(read('tool=compendium&entry=')).toEqual({ toolId: 'compendium', entry: null });
  });

  it('ignores an unknown tool and an entry without a tool', () => {
    expect(read('tool=dice')).toBeNull();
    expect(read('entry=article:vex')).toBeNull();
  });

  it('keeps the parameters of the page', () => {
    const params = new URLSearchParams('q=fog&page=3&tool=details&entry=article:vex');

    expect(writeSideTool(params, { toolId: 'compendium', entry: null }).toString()).toBe(
      'q=fog&page=3&tool=compendium',
    );
    expect(writeSideTool(params, null).toString()).toBe('q=fog&page=3');
  });
});
