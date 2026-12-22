import { screen, within } from '@testing-library/react';

export async function findDetails(name: string): Promise<HTMLElement> {
  const panel = await screen.findByRole('complementary', { name: 'Tool: Details' });
  await within(panel).findByRole('heading', { level: 2, name });

  return panel;
}

export function queryDetails(): HTMLElement | null {
  return screen.queryByRole('complementary', { name: 'Tool: Details' });
}
