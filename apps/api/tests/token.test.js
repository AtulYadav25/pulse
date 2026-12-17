import { describe, it, expect } from 'vitest';
import { generateServiceToken, hashToken, tokenPrefix } from '../src/services/token.service.js';

describe('service tokens', () => {
  it('generates "pls_" followed by 48 hex characters', () => {
    expect(generateServiceToken()).toMatch(/^pls_[0-9a-f]{48}$/);
  });

  it('generates a different token every time', () => {
    const tokens = new Set(Array.from({ length: 100 }, generateServiceToken));

    expect(tokens.size).toBe(100);
  });

  it('hashes with sha256: same input, same 64-character hex hash', () => {
    const token = generateServiceToken();

    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toBe(hashToken(generateServiceToken()));
  });

  it('matches a known sha256 value', () => {
    expect(hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('takes the first 8 characters as the display prefix', () => {
    expect(tokenPrefix('pls_abcdef123456')).toBe('pls_abcd');
  });
});
