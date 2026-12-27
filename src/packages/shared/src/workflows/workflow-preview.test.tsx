import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import { Providers } from '../test/render-app';
import { testBundleWithPackEntries } from '../test/test-plugin-host';
import { WorkflowPreview } from './workflow-preview';

let resizeMain: (width: number) => void;

class ResizeObserverFake {
  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element) {
    if (target.tagName === 'MAIN') {
      resizeMain = (width) =>
        this.callback([{ target, contentRect: new DOMRect(0, 0, width, 0) } as unknown as ResizeObserverEntry], this);
    }
  }
  unobserve() {}
  disconnect() {}
}

function renderPreview() {
  return render(
    <Providers>
      <main>
        <WorkflowPreview
          sections={[]}
          pack={{} as PluginPack}
          pluginId="smoke"
          character={{ entries: [] } as unknown as CharacterDraft}
          sheet={null}
        />
      </main>
    </Providers>,
  );
}

describe('WorkflowPreview', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', ResizeObserverFake));
  afterEach(() => vi.unstubAllGlobals());

  it('is open beside the steps and folded below them when the main area is narrow', async () => {
    renderPreview();
    const trigger = () => screen.getByRole('button', { name: 'Your character' });
    await screen.findByRole('button', { name: 'Your character' });

    act(() => resizeMain(1024));
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');

    act(() => resizeMain(1023));
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('the preview of a plugin with a table of entries', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', ResizeObserverFake));
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the slots and shows the plain list of the entries', async () => {
    const { pack } = testBundleWithPackEntries('ember-choir');
    const sections = pack.sheet!.sections.filter(({ id }) => id === 'breaths' || id === 'verses');
    render(
      <Providers>
        <main>
          <WorkflowPreview
            sections={sections}
            pack={pack}
            pluginId="ember-choir"
            character={{ entries: [{ id: 'ember-choir:calling:cantor' }] } as unknown as CharacterDraft}
            sheet={{
              stats: {
                values: {},
                resources: { 'breaths.first': { max: 2, recharge: 'night' } },
                groups: [{ id: 'verse-1', label: { en: '1st verse' }, resources: ['breaths.first'] }],
                entries: [{ id: 'ember-choir:verse:quiet-watch', group: 'verse-1' }],
              },
              rolls: [],
              hasFailed: false,
            }}
          />
        </main>
      </Providers>,
    );

    const preview = within(await screen.findByRole('main'));
    expect(await preview.findByText('Quiet watch')).toBeInTheDocument();
    expect(preview.getByRole('group', { name: /2 of 2 left/ })).toBeInTheDocument();
    expect(preview.queryByRole('table')).not.toBeInTheDocument();
  });
});
