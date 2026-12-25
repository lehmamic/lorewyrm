export const CardView = {
  HitPoints: 'hitPoints' as CardView,
  AtZero: 'atZero' as CardView,
};
export type CardView = 'hitPoints' | 'atZero';

export type ChosenView = { view: CardView; isAtZero: boolean } | null;

export function shownView(isAtZero: boolean, chosen: ChosenView): CardView {
  if (chosen?.isAtZero === isAtZero) {
    return chosen.view;
  }
  return isAtZero ? CardView.AtZero : CardView.HitPoints;
}
