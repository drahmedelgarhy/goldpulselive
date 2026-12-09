import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { assertNotInsideReplaceableDeployDir, getCommunityDataDir } from './db';

const ENC_PREFIX = 'enc:v1:';
const AAD = Buffer.from('goldprice-community-dm-v1', 'utf8');

let cachedSourceId: string | null = null;
let cachedKeyBuf: Buffer | null = null;

function resolveDmEncryptionKey(): Buffer {
  const envRaw = process.env.COMMUNITY_DM_ENCRYPTION_KEY?.trim();
  if (envRaw) {
    const sourceId = `env:${crypto.createHash('sha256').update(envRaw).digest('hex').slice(0, 16)}`;
    if (cachedKeyBuf && cachedSourceId === sourceId) {
      return cachedKeyBuf;
    }
    const keyBuf = /^[a-f0-9]{64}$/i.test(envRaw)
      ? Buffer.from(envRaw, 'hex')
      : crypto.createHash('sha256').update(envRaw, 'utf8').digest();
    cachedSourceId = sourceId;
    cachedKeyBuf = keyBuf;
    return keyBuf;
  }

  const dataDir = getCommunityDataDir();
  const keyFilePath = path.resolve(dataDir, '.dm_encryption_key');
  assertNotInsideReplaceableDeployDir(keyFilePath);

  if (cachedKeyBuf && cachedSourceId === `file:${keyFilePath}`) {
    return cachedKeyBuf;
  }

  fs.mkdirSync(dataDir, { recursive: true });

  if (fs.existsSync(keyFilePath)) {
    const existingHex = fs.readFileSync(keyFilePath, 'utf8').trim();
    if (/^[a-f0-9]{64}$/i.test(existingHex)) {
      const keyBuf = Buffer.from(existingHex, 'hex');
      cachedSourceId = `file:${keyFilePath}`;
      cachedKeyBuf = keyBuf;
      return keyBuf;
    }
  }

  const generated = crypto.randomBytes(32);
  fs.writeFileSync(keyFilePath, generated.toString('hex'), { encoding: 'utf8', mode: 0o600 });
  cachedSourceId = `file:${keyFilePath}`;
  cachedKeyBuf = generated;
  return generated;
}

export function resetDmEncryptionKeyCache(): void {
  cachedSourceId = null;
  cachedKeyBuf = null;
}

/**
 * Encrypts DM message text at rest using AES-256-GCM with random 96-bit IV + AAD.
 */
export function encryptDmText(plaintext: string): string {
  const key = resolveDmEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(AAD);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypts AES-256-GCM DM message text. Never throws on malformed stored blobs.
 */
export function decryptDmText(stored: string | null | undefined): string {
  if (!stored || typeof stored !== 'string') return '';
  if (!stored.startsWith(ENC_PREFIX)) {
    return stored;
  }
  const rest = stored.slice(ENC_PREFIX.length);
  const parts = rest.split(':');
  if (parts.length !== 3) return '';
  try {
    const key = resolveDmEncryptionKey();
    const iv = Buffer.from(parts[0], 'base64');
    const tag = Buffer.from(parts[1], 'base64');
    const ciphertext = Buffer.from(parts[2], 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(AAD);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '[تعذر فك تشفير الرسالة]';
  }
}
