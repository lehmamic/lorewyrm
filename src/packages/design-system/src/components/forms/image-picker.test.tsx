import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ImagePicker } from './image-picker';

const labels = { chooseLabel: 'Choose image', replaceLabel: 'Replace image', removeLabel: 'Remove image' };

describe('ImagePicker', () => {
  it('passes the picked file on', async () => {
    const onSelect = vi.fn();
    const { container } = render(<ImagePicker {...labels} onSelect={onSelect} hint="PNG, JPEG or WebP" />);
    const file = new File(['x'], 'cover.png', { type: 'image/png' });

    await userEvent.upload(container.querySelector('input[type="file"]') as HTMLInputElement, file);

    expect(onSelect).toHaveBeenCalledWith(file);
    expect(screen.getByRole('button', { name: 'Choose image' })).toHaveAccessibleDescription('PNG, JPEG or WebP');
  });

  it('shows the preview with replace and remove', async () => {
    const onRemove = vi.fn();
    const { container } = render(
      <ImagePicker {...labels} previewUrl="/images/1" onSelect={vi.fn()} onRemove={onRemove} />,
    );

    expect(container.querySelector('img')).toHaveAttribute('src', '/images/1');
    await userEvent.click(screen.getByRole('button', { name: 'Remove image' }));

    expect(onRemove).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Replace image' })).toBeInTheDocument();
  });

  it('puts another action beside its buttons', () => {
    render(
      <ImagePicker
        {...labels}
        previewUrl="/images/1"
        onSelect={vi.fn()}
        onRemove={vi.fn()}
        action={<button type="button">Draw one</button>}
      />,
    );

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Replace image',
      'Draw one',
      'Remove image',
    ]);
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <ImagePicker {...labels} previewUrl="/images/1" onSelect={vi.fn()} onRemove={vi.fn()} />,
    );

    await expectNoAxeViolations(container);
  });
});
