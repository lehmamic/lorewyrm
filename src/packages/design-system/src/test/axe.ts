import axe from 'axe-core';
import { expect } from 'vitest';

export async function expectNoAxeViolations(container: Element) {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
      region: { enabled: false },
    },
  });

  const messages = results.violations.map(
    (violation) => `${violation.id}: ${violation.help} (${violation.nodes.map((node) => node.html).join(', ')})`,
  );

  expect(messages).toEqual([]);
}
