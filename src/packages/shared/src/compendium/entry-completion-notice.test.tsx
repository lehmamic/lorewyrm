import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../i18n/locale';
import { createFixtureApi } from '../test/api-fixtures';
import { compendiumQueries, entryFixture } from '../test/compendium-fixtures';
import { renderApp } from '../test/render-app';

const credit = {
  __typename: 'SourceCredit',
  name: 'Open Rules',
  license: 'CC-BY-4.0',
  attribution: 'This work includes material from the Open Rules.',
};

function open(parts: readonly string[] | null, { locale = Locale.English, credited = true } = {}) {
  const entry = entryFixture({
    language: locale,
    completion: parts && {
      __typename: 'EntryCompletion',
      source: 'open-rules',
      page: 7,
      parts,
      credit: credited ? credit : null,
    },
  });
  return renderApp({
    path: `/compendium/entries/${encodeURIComponent(entry.id)}`,
    locale,
    fetchGraphQL: createFixtureApi({ onQuery: compendiumQueries([entry]) }),
  });
}

const findNotice = (name = 'Added from the SRD') => screen.findByRole('complementary', { name });

describe('the notice about parts of the SRD', () => {
  it('names the shown parts with the source, its license and its attribution', async () => {
    const { container } = open(['image', 'description.en', 'name.en', 'data.level', 'choices']);

    const notice = await findNotice();
    expect(notice).toHaveTextContent(
      'Not in the book, from Open Rules, page 7: Name, Description, Image, Rule values \u00b7 CC BY 4.0',
    );
    expect(notice).toHaveTextContent(credit.attribution);
    expect(within(notice).getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute(
      'rel',
      'license noopener noreferrer',
    );
    await expectNoAxeViolations(container);
  });

  it('is translated and counts only the text in the shown language', async () => {
    open(['description.en', 'name.de'], { locale: Locale.German });

    expect(await findNotice('Aus dem SRD ergänzt')).toHaveTextContent('Nicht im Buch, aus Open Rules, Seite 7: Name');
  });

  it('falls back to the id of a source without a credit', async () => {
    open(['image'], { credited: false });

    expect(await findNotice()).toHaveTextContent('Not in the book, from open-rules, page 7: Image');
  });

  it.each([{ parts: null }, { parts: ['tags', 'wordForms', 'description.de'] }])(
    'stays away when nothing of it is shown: $parts',
    async ({ parts }) => {
      open(parts);

      await screen.findByText(/^Source: /);
      expect(screen.queryByRole('complementary', { name: 'Added from the SRD' })).not.toBeInTheDocument();
    },
  );
});
