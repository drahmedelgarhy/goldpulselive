/**
 * GoldPulse Live AI EXPERT — Server-Only Encrypted Provider Secret Vault
 * -----------------------------------------------------------------
 * Guarantees Section 9, 11 & 12 Secret Isolation:
 * - Provider API keys are NEVER stored in SQLite (`ai_settings`) or `dist/`.
 * - Stored encrypted at rest (AES-256-GCM) inside `persistent_data/ai_expert/.provider_secrets.enc`
 *   with restrictive file permissions (`0o600`), or read from server environment variables.
 * - Write-only from Admin UI: getters NEVER return raw keys or partial prefixes to HTTP clients.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { assertSafeAiDbPath, getAiExpertDataDir } from './db';

interface StoredSecretsPayload {
  fallbackApiKey?: string;
  primaryBearerToken?: string;
  updatedAt: string;
  updatedBy: string;
}

function getSecretVaultPath(): string {
  const target = path.resolve(getAiExpertDataDir(), '.provider_secrets.enc');
  assertSafeAiDbPath(target);
  return target;
}

function deriveVaultKey(): Buffer {
  const masterSeed =
    process.env.AI_EXPERT_VAULT_KEY ||
    process.env.SERVER_SECRET ||
    process.env.JWT_SECRET ||
    `goldprice-local-vault::${os.hostname()}::${process.cwd()}`;
  return crypto.scryptSync(masterSeed, 'goldprice_ai_expert_v1_salt', 32);
}

function readDecryptedVault(): StoredSecretsPayload | null {
  const vaultPath = getSecretVaultPath();
  if (!fs.existsSync(vaultPath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(vaultPath, 'utf8'));
    if (!raw?.iv || !raw?.tag || !raw?.ciphertext) return null;
    const key = deriveVaultKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(raw.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(raw.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(raw.ciphertext, 'base64')),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString('utf8')) as StoredSecretsPayload;
  } catch {
    return null;
  }
}

export function setWriteOnlyProviderSecrets(params: {
  fallbackApiKey?: string;
  primaryBearerToken?: string;
  clearFallbackKey?: boolean;
  clearPrimaryToken?: boolean;
  updatedBy: string;
}): void {
  const current = readDecryptedVault() || {
    updatedAt: new Date().toISOString(),
    updatedBy: params.updatedBy,
  };

  if (params.clearFallbackKey) {
    delete current.fallbackApiKey;
  } else if (typeof params.fallbackApiKey === 'string' && params.fallbackApiKey.trim().length > 0) {
    current.fallbackApiKey = params.fallbackApiKey.trim();
  }

  if (params.clearPrimaryToken) {
    delete current.primaryBearerToken;
  } else if (
    typeof params.primaryBearerToken === 'string' &&
    params.primaryBearerToken.trim().length > 0
  ) {
    current.primaryBearerToken = params.primaryBearerToken.trim();
  }

  current.updatedAt = new Date().toISOString();
  current.updatedBy = params.updatedBy;

  const key = deriveVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(current), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  const vaultPath = getSecretVaultPath();
  const tmpPath = `${vaultPath}.tmp_${process.pid}`;
  fs.writeFileSync(
    tmpPath,
    JSON.stringify({
      v: 1,
      alg: 'aes-256-gcm',
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      ciphertext: ciphertext.toString('base64'),
    }),
    { encoding: 'utf8', mode: 0o600 }
  );
  fs.renameSync(tmpPath, vaultPath);
}

export function resolveFallbackApiKeyServerOnly(): string {
  const vault = readDecryptedVault();
  if (vault?.fallbackApiKey) return vault.fallbackApiKey;
  return (
    process.env.AI_FALLBACK_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    ''
  );
}

export function resolvePrimaryBearerTokenServerOnly(): string {
  const vault = readDecryptedVault();
  if (vault?.primaryBearerToken) return vault.primaryBearerToken;
  return process.env.AI_PRIMARY_API_KEY?.trim() || '';
}

export function getSecretPresenceSummary(): {
  hasFallbackSecret: boolean;
  fallbackSecretSource: 'vault' | 'env' | 'none';
  hasPrimarySecret: boolean;
  primarySecretSource: 'vault' | 'env' | 'none';
  vaultUpdatedAt: string | null;
} {
  const vault = readDecryptedVault();
  const envFallback = Boolean(
    process.env.AI_FALLBACK_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.OPENAI_API_KEY?.trim()
  );
  const envPrimary = Boolean(process.env.AI_PRIMARY_API_KEY?.trim());

  const hasVaultFallback = Boolean(vault?.fallbackApiKey);
  const hasVaultPrimary = Boolean(vault?.primaryBearerToken);

  return {
    hasFallbackSecret: hasVaultFallback || envFallback,
    fallbackSecretSource: hasVaultFallback ? 'vault' : envFallback ? 'env' : 'none',
    hasPrimarySecret: hasVaultPrimary || envPrimary,
    primarySecretSource: hasVaultPrimary ? 'vault' : envPrimary ? 'env' : 'none',
    vaultUpdatedAt: vault?.updatedAt || null,
  };
}

export function redactSecretsFromText(input: string): string {
  if (!input) return '';
  let out = String(input);
  const secrets = [resolveFallbackApiKeyServerOnly(), resolvePrimaryBearerTokenServerOnly()].filter(
    (s) => s && s.length >= 6
  );
  for (const sec of secrets) {
    out = out.split(sec).join('[REDACTED_SECRET]');
  }
  out = out.replace(/(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z_-]{16,})/g, '[REDACTED_API_KEY]');
  return out;
}
