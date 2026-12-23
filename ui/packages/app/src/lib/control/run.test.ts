import { describe, expect, it } from 'vitest';
import { asPlan, fieldOf } from './run';

describe('fieldOf', () => {
  it('names the form field a server error names', () => {
    expect(fieldOf('missing field `unitId` at line 1', ['kind', 'unitId'])).toBe('unitId');
    expect(fieldOf('unknown field `bogus`, expected `kind`', ['kind'])).toBe('kind');
    expect(fieldOf('refused: the account is held', ['kind'])).toBeNull();
  });
});

describe('asPlan', () => {
  const plan = {
    dryRun: true,
    tool: 'system.power.wake',
    summary: 'Wake thor',
    changes: [{ target: 'thor', action: 'wake' }],
    detailed: true,
    inputs: { id: 'x' },
    howToExecute: 'call again',
  };

  it('accepts an execution plan', () => {
    expect(asPlan(plan)).toEqual({
      ...plan,
      changes: [{ target: 'thor', action: 'wake', detail: null }],
    });
  });

  it('rejects anything else', () => {
    expect(asPlan({ ...plan, dryRun: false })).toBeNull();
    expect(asPlan({ ...plan, changes: [{ target: 1 }] })).toBeNull();
    expect(asPlan({ updated: true })).toBeNull();
  });
});
