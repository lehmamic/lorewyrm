import { afterEach, describe, expect, it } from 'vitest';

import { findPageSections } from './find-page-sections';

describe('findPageSections', () => {
  afterEach(() => document.body.replaceChildren());

  it('finds headings and labelled parts of the page and the side panel, each with a key of its own', () => {
    document.body.innerHTML = `
      <header><h1>App</h1></header>
      <main aria-hidden="true">
        <h1>The   gate</h1>
        <h2>Clues</h2>
        <section aria-labelledby="npcs"><h2 id="npcs">NPCs</h2></section>
        <ul><li aria-label="Aria">14</li><li>Plain</li></ul>
        <h2>Clues</h2>
        <div hidden><h2>Old</h2></div>
      </main>
      <div role="dialog" data-slot="sheet"><h2>Bandit</h2></div>
      <aside><div data-side-tools=""><h2>Harbour Guard</h2><div hidden><h2>Compendium</h2></div></div></aside>
      <div role="dialog"><h2>Command bar</h2></div>
    `;

    expect(findPageSections().map(({ key, element }) => [key, element.tagName])).toEqual([
      ['The gate#1', 'H1'],
      ['Clues#1', 'H2'],
      ['NPCs#1', 'SECTION'],
      ['Aria#1', 'LI'],
      ['Clues#2', 'H2'],
      ['Bandit#1', 'H2'],
      ['Harbour Guard#1', 'H2'],
    ]);
  });

  it('leaves out the headings of a part that is marked as unlisted', () => {
    document.body.innerHTML = `
      <main>
        <h2>Secrets</h2>
        <ul data-unlisted><li><h3>The oath</h3><h4>To the drowned queen</h4></li></ul>
      </main>
    `;

    expect(findPageSections().map(({ title }) => title)).toEqual(['Secrets']);
  });
});
