import { describe, expect, it } from 'vitest';

import { CardView, type ChosenView, shownView } from './card-view';

const { HitPoints, AtZero } = CardView;

describe('shownView', () => {
  it.each<[boolean, ChosenView, CardView]>([
    [false, null, HitPoints],
    [true, null, AtZero],
    [false, { view: AtZero, isAtZero: false }, AtZero],
    [false, { view: HitPoints, isAtZero: false }, HitPoints],
    [true, { view: HitPoints, isAtZero: true }, HitPoints],
    [true, { view: AtZero, isAtZero: true }, AtZero],
    [true, { view: HitPoints, isAtZero: false }, AtZero],
    [false, { view: AtZero, isAtZero: true }, HitPoints],
  ])('at zero %s with the choice %o shows %s', (isAtZero, chosen, view) => {
    expect(shownView(isAtZero, chosen)).toBe(view);
  });
});
