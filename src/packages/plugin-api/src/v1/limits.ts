import type { OptionLimit } from './schema-types.ts';

function isWithin(ids: readonly string[], pool: readonly string[]): boolean {
  const left = [...pool];
  return ids.every((id) => {
    const index = left.indexOf(id);
    if (index < 0) {
      return false;
    }
    left.splice(index, 1);
    return true;
  });
}

export function isLimitBroken(limit: OptionLimit, picked: readonly string[], kept: readonly string[] = []): boolean {
  const counted = picked.filter((id) => limit.options.includes(id));
  return counted.length > limit.max && !(limit.sparesKept === true && isWithin(counted, kept));
}
