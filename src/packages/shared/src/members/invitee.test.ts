import { describe, expect, it } from 'vitest';

import { inviteeOf } from './invitee';

describe('inviteeOf', () => {
  it('takes a text with an at sign as email and everything else as name', () => {
    expect(inviteeOf(' bram@example.com ')).toEqual({ email: 'bram@example.com' });
    expect(inviteeOf(' Bram ')).toEqual({ name: 'Bram' });
  });
});
