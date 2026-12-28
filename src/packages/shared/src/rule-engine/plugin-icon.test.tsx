import { render } from '@testing-library/react';
import { Skull } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import type { IconName } from '@lorewyrm/plugin-api';

import { PluginIcon } from './plugin-icon';

function drawn(element: React.ReactElement) {
  const { container } = render(element);
  return container.querySelector('svg')!;
}

describe('PluginIcon', () => {
  it('draws a built-in icon, an own shape and the neutral icon alike and as decoration', () => {
    const builtIn = drawn(<PluginIcon icon={{ name: 'moon' }} />);
    const own = drawn(<PluginIcon icon={{ path: 'M4 4l16 16' }} />);
    const neutral = drawn(<PluginIcon icon={null} />);

    expect(builtIn).toHaveClass('lucide-moon');
    expect(own.querySelector('path')).toHaveAttribute('d', 'M4 4l16 16');
    expect(neutral).toHaveClass('lucide-circle-dashed');
    for (const icon of [builtIn, own, neutral]) {
      expect(icon).toHaveAttribute('aria-hidden', 'true');
      expect(icon).toHaveAttribute('viewBox', '0 0 24 24');
      expect(icon).toHaveAttribute('stroke', 'currentColor');
      expect(icon).toHaveAttribute('fill', 'none');
    }
  });

  it('draws the fallback for an icon of a newer plugin API', () => {
    const icon = { name: 'icon-of-tomorrow' as IconName };

    expect(drawn(<PluginIcon icon={icon} />)).toHaveClass('lucide-circle-dashed');
    expect(drawn(<PluginIcon icon={icon} fallback={Skull} />)).toHaveClass('lucide-skull');
  });
});
