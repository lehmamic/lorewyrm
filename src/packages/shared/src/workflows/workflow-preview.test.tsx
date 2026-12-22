import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import { Providers } from '../test/render-app';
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
