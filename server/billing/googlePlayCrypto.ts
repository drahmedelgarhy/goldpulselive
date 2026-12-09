import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getBillingDataDir } from './entitlementsDb';

const HKDF_SALT = 'goldprice_gplay_token_salt_v1';
const HKDF_INFO = 'goldprice_gplay_aes256gcm_key_v1';
const SERVER_SECRET_PATH = path.join(process.cwd(), 'src', 'data', '.server_secret');
let cachedPersistentKey: Buffer | null = null;

function readOrCreatePersistentBillingKey(): Buffer {
  if (cachedPersistentKey) return cachedPersistentKey;
  try {
    const keyDir = getBillingDataDir();
    const keyPath = path.join(keyDir, '.token_enc_key');
    if (fs.existsSync(keyPath)) {
      const existing = fs.readFileSync(keyPath, 'utf8').trim();
      if (existing.length >= 32) {
        cachedPersistentKey = Buffer.from(existing, 'utf8');
        return cachedPersistentKey;
      }
    }
    fs.mkdirSync(keyDir, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(keyPath, generated, { encoding: 'utf8', mode: 0o600 });
    cachedPersistentKey = Buffer.from(generated, 'utf8');
    return cachedPersistentKey;
  } catch {
    cachedPersistentKey = crypto.randomBytes(32);
    return cachedPersistentKey;
  }
}

function readRawSecretMaterial(explicitSecret?: string | Buffer): Buffer {
  if (Buffer.isBuffer(explicitSecret) && explicitSecret.length > 0) {
    return explicitSecret;
  }
  if (typeof explicitSecret === 'string' && explicitSecret.trim().length > 0) {
    return Buffer.from(explicitSecret.trim(), 'utf8');
  }

  const dedicatedEnv = process.env.GOOGLE_PLAY_TOKEN_ENCRYPTION_KEY?.trim();
  if (dedicatedEnv && dedicatedEnv.length >= 16) {
    return Buffer.from(dedicatedEnv, 'utf8');
  }

  const jwtEnv = process.env.JWT_SECRET?.trim();
  if (jwtEnv && jwtEnv.length >= 16) {
    return Buffer.from(jwtEnv, 'utf8');
  }

  try {
    if (fs.existsSync(SERVER_SECRET_PATH)) {
      const diskSecret = fs.readFileSync(SERVER_SECRET_PATH, 'utf8').trim();
      if (diskSecret.length >= 16) {
        return Buffer.from(diskSecret, 'utf8');
      }
    }
  } catch {
    // ignore read error; fall back to persisted billing key
  }

  return readOrCreatePersistentBillingKey();
}

export function resolveTokenEncryptionKey(explicitSecret?: string | Buffer): Buffer {
  const rawMaterial = readRawSecretMaterial(explicitSecret);
  const derived = crypto.hkdfSync('sha256', rawMaterial, HKDF_SALT, HKDF_INFO, 32);
  return Buffer.from(derived);
}

/**
 * Encrypts a Google Play purchaseToken using AES-256-GCM bound to its SHA-256 tokenHash via AAD.
 */
export function encryptPurchaseToken(
  purchaseToken: string,
  tokenHash: string,
  explicitSecret?: string | Buffer
): string {
  const cleanToken = String(purchaseToken || '').trim();
  if (!cleanToken) {
    throw new Error('Cannot encrypt empty purchaseToken');
  }
  const key = resolveTokenEncryptionKey(explicitSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(`gplay_tok_v1:${tokenHash}`, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(cleanToken, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `enc_v1.${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptPurchaseToken(
  encryptedPayload: string | null | undefined,
  tokenHash: string,
  explicitSecret?: string | Buffer
): string | null {
  const raw = String(encryptedPayload || '').trim();
  if (!raw || !raw.startsWith('enc_v1.')) return null;
  const parts = raw.split('.');
  if (parts.length !== 4) return null;

  try {
    const iv = Buffer.from(parts[1], 'base64url');
    const authTag = Buffer.from(parts[2], 'base64url');
    const ciphertext = Buffer.from(parts[3], 'base64url');
    if (iv.length !== 12 || authTag.length !== 16) return null;

    const key = resolveTokenEncryptionKey(explicitSecret);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(Buffer.from(`gplay_tok_v1:${tokenHash}`, 'utf8'));
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Redacts Google Play purchase tokens, Bearer secrets, and query token values from error strings/logs.
 */
export function redactPurchaseTokensInText(input: string | undefined | null, maxLen = 240): string {
  const raw = String(input || '').trim();
  if (!raw) return '';
  const sanitized = raw
    .replace(/(\/tokens\/)([^/:?\s"'&#]+)/gi, '$1[REDACTED]')
    .replace(/([?&]token=)([^&\s"']+)/gi, '$1[REDACTED]')
    .replace(/(purchaseToken["'\s:=]+)([^"'\s,&}]+)/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED]');
  return sanitized.length > maxLen ? `${sanitized.slice(0, maxLen)}...` : sanitized;
}
