import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { createPkcePair, createState } from './pkce.ts';

describe('createPkcePair', () => {
  it('derives the challenge from a new verifier', () => {
    const { verifier, challenge } = createPkcePair();

    expect(verifier).toMatch(/^[\w-]{43}$/);
    expect(challenge).toBe(createHash('sha256').update(verifier).digest('base64url'));
    expect(createPkcePair().verifier).not.toBe(verifier);
  });
});

describe('createState', () => {
  it('is different every time', () => {
    expect(createState()).not.toBe(createState());
  });
});
