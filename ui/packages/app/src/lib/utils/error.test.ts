import { describe, it, expect } from 'vitest';
import { errorMessage } from './error';

describe('errorMessage', () => {
  it('reads an API error body', () => {
    expect(errorMessage({ error: 'nope' })).toBe('nope');
  });

  it('reads an Error', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
  });

  it('falls back to the string form', () => {
    expect(errorMessage('plain')).toBe('plain');
  });
});
