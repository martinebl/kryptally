import { describe, it, expect } from 'vitest';
import { plural } from '$lib/text';

describe('plural', () => {
  it('uses the singular for one and the plural otherwise', () => {
    expect(plural(1, 'row')).toBe('1 row');
    expect(plural(0, 'row')).toBe('0 rows');
    expect(plural(3, 'entry', 'entries')).toBe('3 entries');
  });
});
