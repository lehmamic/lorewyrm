export function balancedColumns(count: number, fitting: number): { columns: number; isLastWide: boolean } {
  const most = Math.max(1, Math.min(fitting, count));
  for (let columns = most; columns > 1; columns--) {
    if (count % columns !== 1) {
      return { columns, isLastWide: false };
    }
  }
  return { columns: most, isLastWide: most > 1 };
}
