export function balancedColumns(count: number, fitting: number): { columns: number; isLastWide: boolean } {
  const rows = Math.max(1, Math.ceil(count / Math.max(1, fitting)));
  const most = Math.max(1, Math.ceil(count / rows));
  for (let columns = most; columns > 1; columns--) {
    if (count % columns !== 1) {
      return { columns, isLastWide: false };
    }
  }
  return { columns: most, isLastWide: most > 1 };
}
