import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

import { env } from '@/env';
import { isMockMode, MOCK_TOKEN_ENCRYPTION_KEY } from '@/mocks/mode';

/**
 * Encryption at rest for integration tokens (engineering standards § 3): AES-256-GCM with a fresh 12-byte iv per
 * encryption and the key from `TOKEN_ENCRYPTION_KEY` (32 bytes, base64). Only `src/integrations/**` and the
 * settings actions may import this module (lint rule), so the plain token never reaches anything else.
 */
const ALGORITHM = 'aes-256-gcm';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const LAST_CHARS_SHOWN = 4;

/** What is stored for a token: all three base64, none of them the token. */
export interface EncryptedToken {
  ciphertext: string;
  iv: string;
  tag: string;
}

/** `TOKEN_ENCRYPTION_KEY`, or the fixed mock key in mock mode (which only guards the fake mock token). */
const defaultKey = (): string | undefined =>
  isMockMode() ? MOCK_TOKEN_ENCRYPTION_KEY : env.TOKEN_ENCRYPTION_KEY;

function keyFrom(base64Key: string | undefined): Buffer {
  if (!base64Key) throw new Error('TOKEN_ENCRYPTION_KEY is not set');
  const key = Buffer.from(base64Key, 'base64');
  if (key.length !== KEY_BYTES)
    throw new Error(`TOKEN_ENCRYPTION_KEY must be ${KEY_BYTES} bytes, base64-encoded`);
  return key;
}

/** Encrypts a token. `base64Key` defaults to `TOKEN_ENCRYPTION_KEY` (the mock key in mock mode). */
export function encryptToken(plain: string, base64Key = defaultKey()): EncryptedToken {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, keyFrom(base64Key), iv, { authTagLength: TAG_BYTES });
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  };
}

/** Decrypts a token; throws when the key is wrong or anything stored was changed. */
export function decryptToken(encrypted: EncryptedToken, base64Key = defaultKey()): string {
  const decipher = createDecipheriv(ALGORITHM, keyFrom(base64Key), Buffer.from(encrypted.iv, 'base64'), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAuthTag(Buffer.from(encrypted.tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

/** The only part of a token the app shows (with its expiry date). */
export function tokenLast4(plain: string): string {
  return plain.slice(-LAST_CHARS_SHOWN);
}
