import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { decryptToken, encryptToken, tokenLast4 } from '@/integrations/crypto';

const PLAIN = 'pat-abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJK';

vi.mock('@/env', async () => {
  const { randomBytes: bytes } = await import('node:crypto');
  return { env: { TOKEN_ENCRYPTION_KEY: bytes(32).toString('base64') } };
});

/** Flips the first character of a base64 string to another valid base64 character. */
const tamper = (value: string): string => `${value.startsWith('A') ? 'B' : 'A'}${value.slice(1)}`;

describe('token encryption (AES-256-GCM)', () => {
  it('round-trips a token', () => {
    expect(decryptToken(encryptToken(PLAIN))).toBe(PLAIN);
  });

  it('uses a fresh iv every time, so the same token encrypts differently', () => {
    const first = encryptToken(PLAIN);
    const second = encryptToken(PLAIN);
    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it('fails when the tag has been tampered with', () => {
    const encrypted = encryptToken(PLAIN);
    expect(() => decryptToken({ ...encrypted, tag: tamper(encrypted.tag) })).toThrow();
  });

  it('fails when the ciphertext has been tampered with', () => {
    const encrypted = encryptToken(PLAIN);
    expect(() => decryptToken({ ...encrypted, ciphertext: tamper(encrypted.ciphertext) })).toThrow();
  });

  it('fails with a different key', () => {
    const encrypted = encryptToken(PLAIN);
    expect(() => decryptToken(encrypted, randomBytes(32).toString('base64'))).toThrow();
  });

  it('never contains the plain token in any stored field', () => {
    const encrypted = encryptToken(PLAIN);
    const stored = JSON.stringify(encrypted);
    expect(stored).not.toContain(PLAIN);
    expect(Buffer.from(encrypted.ciphertext, 'base64').toString('utf8')).not.toContain(PLAIN);
  });

  it('refuses a key that is not 32 bytes', () => {
    expect(() => encryptToken(PLAIN, randomBytes(16).toString('base64'))).toThrow(/32 bytes/);
  });

  it('refuses to run without a key', () => {
    expect(() => encryptToken(PLAIN, '')).toThrow(/TOKEN_ENCRYPTION_KEY/);
  });

  it('keeps only the last 4 characters for display', () => {
    expect(tokenLast4(PLAIN)).toBe('HIJK');
  });
});
