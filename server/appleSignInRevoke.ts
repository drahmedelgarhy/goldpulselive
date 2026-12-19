import fs from 'node:fs';
import crypto from 'node:crypto';

export interface AppleRevokeResult {
  revoked: boolean;
  reason?: string;
  status?: number;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function createAppleClientSecret(params: {
  teamId: string;
  keyId: string;
  clientId: string;
  privateKeyPem: string;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'ES256', kid: params.keyId };
  const payload = {
    iss: params.teamId,
    iat: now,
    exp: now + 300,
    aud: 'https://appleid.apple.com',
    sub: params.clientId,
  };
  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const sig = crypto.sign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: params.privateKeyPem,
    dsaEncoding: 'ieee-p1363',
  });
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

async function postFormWithTimeout(
  url: string,
  params: Record<string, string>,
  timeoutMs = 8000
): Promise<{ status: number; bodyText: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params).toString(),
      signal: controller.signal,
    });
    const bodyText = await res.text().catch(() => '');
    return { status: res.status, bodyText };
  } finally {
    clearTimeout(timer);
  }
}

export async function revokeAppleTokens(authorizationCode: string): Promise<AppleRevokeResult> {
  const code = String(authorizationCode || '').trim();
  if (!code) return { revoked: false, reason: 'missing_code' };

  const keyPath = (process.env.APPLE_SIWA_KEY_PATH || '').trim();
  const keyId = (process.env.APPLE_SIWA_KEY_ID || '').trim();
  const teamId = (process.env.APPLE_TEAM_ID || '3WY9H6TDR5').trim();
  const clientId = (process.env.APPLE_SIWA_CLIENT_ID || 'com.goldpulselive.live').trim();

  if (!keyPath || !keyId || !teamId || !clientId) {
    return { revoked: false, reason: 'not_configured' };
  }

  let privateKeyPem: string;
  try {
    privateKeyPem = fs.readFileSync(keyPath, 'utf8');
  } catch {
    return { revoked: false, reason: 'key_read_failed' };
  }

  try {
    const clientSecret = createAppleClientSecret({
      teamId,
      keyId,
      clientId,
      privateKeyPem,
    });

    const tokenRes = await postFormWithTimeout('https://appleid.apple.com/auth/token', {
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: 'authorization_code',
    });

    if (tokenRes.status < 200 || tokenRes.status >= 300) {
      console.warn('[appleSignInRevoke] token exchange failed:', tokenRes.status);
      return { revoked: false, reason: 'token_exchange_failed', status: tokenRes.status };
    }

    let refreshToken = '';
    try {
      const parsed = JSON.parse(tokenRes.bodyText);
      refreshToken = typeof parsed?.refresh_token === 'string' ? parsed.refresh_token.trim() : '';
    } catch {
      return { revoked: false, reason: 'token_parse_failed' };
    }

    if (!refreshToken) {
      return { revoked: false, reason: 'missing_refresh_token' };
    }

    const revokeRes = await postFormWithTimeout('https://appleid.apple.com/auth/revoke', {
      client_id: clientId,
      client_secret: clientSecret,
      token: refreshToken,
      token_type_hint: 'refresh_token',
    });

    if (revokeRes.status < 200 || revokeRes.status >= 300) {
      console.warn('[appleSignInRevoke] token revoke failed:', revokeRes.status);
      return { revoked: false, reason: 'revoke_failed', status: revokeRes.status };
    }

    return { revoked: true, status: revokeRes.status };
  } catch (err: any) {
    console.warn('[appleSignInRevoke] error:', err?.message || err);
    return { revoked: false, reason: 'exception' };
  }
}
