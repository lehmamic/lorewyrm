import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Locale } from '../i18n/locale';
import { Providers } from '../test/render-app';
import { DetailInput } from './detail-input';

const field = {
  isLong: false,
  options: [
    { id: 'calm', label: { en: 'Calm' } },
    { id: 'wild', label: { en: 'Wild' } },
  ],
};

function setUp(text: string) {
  const onChange = vi.fn();
  render(
    <Providers locale={Locale.English}>
      <DetailInput field={field} text={text} onChange={onChange} />
    </Providers>,
  );
  return { user: userEvent.setup(), onChange };
}

describe('DetailInput with options', () => {
  it.each([
    ['', 'Wild', 'wild'],
    ['calm', 'Not chosen', ''],
  ])('changes "%s" with the option %s to "%s"', async (text, option, expected) => {
    const { user, onChange } = setUp(text);

    await user.click(await screen.findByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: option }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(expected);
  });

  it('keeps a value that is no option any more', async () => {
    setUp('stormy');

    expect(await screen.findByRole('combobox')).toHaveTextContent('stormy');
  });
});
