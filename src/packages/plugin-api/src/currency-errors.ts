export function currencyErrors(where: string, currencies: readonly { key: string; value: number }[]): string[] {
  const keys = currencies.map(({ key }) => key);
  const values = currencies.map(({ value }) => value).sort((first, second) => first - second);
  const errors = keys
    .filter((key, index) => keys.indexOf(key) !== index)
    .map((key) => `${where}: the key '${key}' is used twice, give each coin its own key.`);
  if (values[0] !== 1) {
    errors.push(`${where}: no coin has the value 1, give the values in the smallest unit.`);
  }
  values.slice(1).forEach((value, index) => {
    if (value % values[index]! !== 0) {
      errors.push(`${where}: the value ${values[index]} does not divide ${value}, change cannot be given.`);
    }
  });
  return errors;
}
