import { describe, expect, it } from 'vitest';
import { uuid7 } from './uuid7';

describe('uuid7', () => {
  it('has the version, the variant and the time of a UUIDv7', () => {
    const at = Date.parse('2027-01-01T12:34:56.789Z');
    const id = uuid7(at);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(parseInt(id.replaceAll('-', '').slice(0, 12), 16)).toBe(at);
  });

  it('sorts by time and never repeats', () => {
    expect(uuid7(1_000) < uuid7(2_000)).toBe(true);
    expect(new Set(Array.from({ length: 100 }, () => uuid7(1_000))).size).toBe(100);
  });
});
