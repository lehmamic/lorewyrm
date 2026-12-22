import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { viewport } from './styles/breakpoint';
import { useMediaQuery } from './use-media-query';

function Probe() {
  return <output>{String(useMediaQuery(viewport.belowLaptop))}</output>;
}

describe('useMediaQuery', () => {
  afterEach(() => vi.restoreAllMocks());

  it('follows the query', () => {
    const list = Object.assign(new EventTarget(), { matches: false, media: viewport.belowLaptop });
    vi.spyOn(window, 'matchMedia').mockReturnValue(list as unknown as MediaQueryList);
    render(<Probe />);
    expect(screen.getByRole('status')).toHaveTextContent('false');

    act(() => {
      list.matches = true;
      list.dispatchEvent(new Event('change'));
    });

    expect(screen.getByRole('status')).toHaveTextContent('true');
  });
});
