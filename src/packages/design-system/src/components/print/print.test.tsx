import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { PrintCard, PrintCardGrid } from './print-card';
import { PrintCardSize } from './print-card-size';
import { PrintFrame } from './print-frame';
import { PrintFrameShape } from './print-frame-shape';
import { PrintMark } from './print-mark';
import { PrintMarkFill } from './print-mark-fill';
import { PrintMarkShape } from './print-mark-shape';
import { PrintPage } from './print-page';
import { PrintPaper } from './print-paper';

describe('PrintPage and PrintFrame', () => {
  it.each(Object.values(PrintFrameShape))('names a %s by its label', async (shape) => {
    const { container } = render(
      <PrintPaper>
        <PrintPage label="Page 1" width={200} height={300}>
          <PrintFrame x={10} y={20} width={80} height={40} shape={shape} label="Armor Class">
            16
          </PrintFrame>
        </PrintPage>
      </PrintPaper>,
    );

    expect(screen.getByRole('region', { name: 'Page 1' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Armor Class' })).toHaveTextContent('16');
    await expectNoAxeViolations(container);
  });
});

describe('PrintMark', () => {
  it.each(Object.values(PrintMarkFill))('says %s in words, not only by its shape', async (fill) => {
    const { container } = render(<PrintMark shape={PrintMarkShape.Diamond} fill={fill} label={`Mark ${fill}`} />);

    expect(screen.getByRole('img', { name: `Mark ${fill}` })).toHaveAttribute('data-fill', fill);
    await expectNoAxeViolations(container);
  });

  it('is hidden from assistive technology without a label', () => {
    render(<PrintMark />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('PrintCard', () => {
  it.each(Object.values(PrintCardSize))('shows every part of a %s card', async (size) => {
    const { container } = render(
      <PrintCardGrid size={size}>
        <PrintCard
          title="Ember Dart"
          size={size}
          subtitle="Level 1"
          counter="1/2"
          facts={<p>120 feet</p>}
          footer="Reed Book, p. 12"
        >
          A dart of fire.
        </PrintCard>
      </PrintCardGrid>,
    );

    const card = screen.getByRole('article', { name: 'Ember Dart' });
    for (const text of ['Level 1', '1/2', '120 feet', 'Reed Book, p. 12', 'A dart of fire.']) {
      expect(card).toHaveTextContent(text);
    }
    await expectNoAxeViolations(container);
  });
});
