import { describe, it, expect } from 'vitest';
import { newestPerId } from './newestPerId';

describe('newestPerId', () => {
  it('keeps ids in first-occurrence order', () => {
    const rows = [
      { id: 'b', last_seen_at: 1 },
      { id: 'a', last_seen_at: 1 },
      { id: 'b', last_seen_at: 2 },
    ];
    expect(newestPerId(rows).map(r => r.id)).toEqual(['b', 'a']);
  });

  it('keeps the most recently seen row per id', () => {
    const rows = [
      { id: 'a', last_seen_at: 1, tag: 'old' },
      { id: 'a', last_seen_at: 3, tag: 'new' },
      { id: 'a', last_seen_at: 2, tag: 'mid' },
    ];
    expect(newestPerId(rows)).toEqual([{ id: 'a', last_seen_at: 3, tag: 'new' }]);
  });

  it('keeps the first row when last_seen_at ties', () => {
    const rows = [
      { id: 'a', last_seen_at: 5, tag: 'first' },
      { id: 'a', last_seen_at: 5, tag: 'second' },
    ];
    expect(newestPerId(rows)).toEqual([{ id: 'a', last_seen_at: 5, tag: 'first' }]);
  });
});
