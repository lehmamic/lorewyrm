import { describe, expect, it } from 'vitest';

import { hasDynamicImport } from './module-loading.ts';

describe('hasDynamicImport', () => {
  it.each([
    "import('/x.js')",
    "import ('/x.js')",
    "import\n('/x.js')",
    "import/**/('/x.js')",
    "import/* a */ /* b */('/x.js')",
    "import// a\n('/x.js')",
    "import<!-- a\n('/x.js')",
    "import\n--> a\n('/x.js')",
    "import.source('/x.js')",
    "import . /**/ defer ('/x.js')",
    "[...import('/x.js')]",
    "a=>import('/x.js')",
  ])('finds %j', (script) => {
    expect(hasDynamicImport(script)).toBe(true);
  });

  it.each(["const text = 'You import goods.';", 'reimport(1)', '$import(1)', 'const important = (1);', 'imports(1)'])(
    'leaves %j alone',
    (script) => {
      expect(hasDynamicImport(script)).toBe(false);
    },
  );

  it('stays fast on a long run of comments', () => {
    expect(hasDynamicImport(`import${'/**///\n'.repeat(20_000)}x`)).toBe(false);
  });
});
