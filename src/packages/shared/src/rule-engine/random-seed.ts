const highestSeed = 0x7fffffff;

export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! & highestSeed;
}
