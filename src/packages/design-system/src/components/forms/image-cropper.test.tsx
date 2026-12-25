import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { cropAreaOf, initialCrop, type SquareCrop } from './crop-area';
import { ImageCropper } from './image-cropper';

describe('cropAreaOf', () => {
  it('centres the largest square of a landscape and of a portrait picture', () => {
    expect(cropAreaOf({ width: 800, height: 400 }, initialCrop)).toEqual({ left: 200, top: 0, side: 400 });
    expect(cropAreaOf({ width: 300, height: 900 }, initialCrop)).toEqual({ left: 0, top: 300, side: 300 });
    expect(cropAreaOf({ width: 500, height: 500 }, initialCrop)).toEqual({ left: 0, top: 0, side: 500 });
  });

  it('reaches both ends and never leaves the picture', () => {
    const size = { width: 800, height: 400 };

    expect(cropAreaOf(size, { x: 0, y: 0, zoom: 1 })).toEqual({ left: 0, top: 0, side: 400 });
    expect(cropAreaOf(size, { x: 1, y: 1, zoom: 1 })).toEqual({ left: 400, top: 0, side: 400 });
    expect(cropAreaOf(size, { x: 7, y: -3, zoom: 0 })).toEqual({ left: 400, top: 0, side: 400 });
  });

  it('cuts a quarter of the shorter edge at full zoom', () => {
    expect(cropAreaOf({ width: 800, height: 400 }, { x: 1, y: 1, zoom: 4 })).toEqual({
      left: 700,
      top: 300,
      side: 100,
    });
    expect(cropAreaOf({ width: 800, height: 400 }, { x: 1, y: 1, zoom: 9 }).side).toBe(100);
  });
});

function Harness({ onChange }: { onChange: (crop: SquareCrop) => void }) {
  const [value, setValue] = useState(initialCrop);

  return (
    <ImageCropper
      src="data:image/png;base64,eA=="
      value={value}
      onChange={(crop) => {
        setValue(crop);
        onChange(crop);
      }}
      zoomLabel="Zoom"
      horizontalLabel="Horizontal position"
      verticalLabel="Vertical position"
    />
  );
}

function renderCropper() {
  const onChange = vi.fn<(crop: SquareCrop) => void>();
  const view = render(<Harness onChange={onChange} />);
  const image = view.container.querySelector('img') as HTMLImageElement;
  Object.defineProperty(image, 'naturalWidth', { value: 800 });
  Object.defineProperty(image, 'naturalHeight', { value: 400 });
  fireEvent.load(image);

  return { ...view, image, onChange };
}

describe('ImageCropper', () => {
  it('moves and zooms the section with controls in tab order', async () => {
    const user = userEvent.setup();
    const { image, onChange } = renderCropper();
    const zoom = screen.getByRole('slider', { name: 'Zoom' });

    await user.tab();
    expect(zoom).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('slider', { name: 'Horizontal position' })).toHaveFocus();

    expect(screen.getByRole('slider', { name: 'Vertical position' })).toBeDisabled();

    fireEvent.change(screen.getByRole('slider', { name: 'Horizontal position' }), { target: { value: '1' } });
    expect(onChange).toHaveBeenLastCalledWith({ x: 1, y: 0.5, zoom: 1 });
    expect(image.getAttribute('style')).toContain('-100%');

    fireEvent.change(zoom, { target: { value: '2' } });
    expect(onChange).toHaveBeenLastCalledWith({ x: 1, y: 0.5, zoom: 2 });
    expect(image.getAttribute('style')).toContain('400%');
    expect(screen.getByRole('slider', { name: 'Vertical position' })).toBeEnabled();
  });

  it('moves the picture by dragging and stops at its edge', () => {
    const { onChange } = renderCropper();
    const stage = screen.getByTestId('crop-stage');
    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({ width: 200 } as DOMRect);

    fireEvent.pointerDown(stage, { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 150, clientY: 60 });
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.25, y: 0.5, zoom: 1 });

    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 900, clientY: 100 });
    expect(onChange).toHaveBeenLastCalledWith({ x: 0, y: 0.5, zoom: 1 });

    fireEvent.pointerUp(stage, { pointerId: 1 });
    onChange.mockClear();
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 10, clientY: 10 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('has no axe violations', async () => {
    const { container } = renderCropper();

    await expectNoAxeViolations(container);
  });
});
