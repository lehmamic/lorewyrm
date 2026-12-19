export type PrintFits = Readonly<Record<string, number>>;

const tolerance = 1;

export function fittingCount(list: HTMLElement): number {
  const area = list.getBoundingClientRect();
  const children = [...list.children];
  const firstOutside = children.findIndex((child) => {
    const { bottom, right } = child.getBoundingClientRect();
    return bottom > area.bottom + tolerance || right > area.right + tolerance;
  });
  return firstOutside < 0 ? children.length : Math.max(0, firstOutside - 1);
}
