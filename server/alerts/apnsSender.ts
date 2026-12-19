import crypto from 'node:crypto';
import fs from 'node:fs';
import http2 from 'node:http2';
import { disableDevice } from './alertsDb';

export interface ApnsSendResult {
  sent: boolean;
  status?: number;
  reason?: string;
}

let cachedJwt = '';
let cachedJwtIssuedAtMs = 0;
let cachedKeyPath = '';
let cachedKeyPem = '';

function base64UrlEncode(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function getApnsConfig() {
  const keyPath = (process.env.APNS_KEY_PATH || '').trim();
  const keyId = (process.env.APNS_KEY_ID || '').trim();
  const teamId = (process.env.APNS_TEAM_ID || '3WY9H6TDR5').trim();
  const topic = (process.env.APNS_TOPIC || 'com.goldpulselive.live').trim();
  const host = (process.env.APNS_HOST || 'api.push.apple.com').trim();
  return { keyPath, keyId, teamId, topic, host };
}

export function isApnsConfigured(): boolean {
  const { keyPath, keyId, teamId } = getApnsConfig();
  return Boolean(keyPath && keyId && teamId && fs.existsSync(keyPath));
}

function getApnsJwt(): string {
  const { keyPath, keyId, teamId } = getApnsConfig();
  const nowMs = Date.now();
  if (cachedJwt && nowMs - cachedJwtIssuedAtMs < 50 * 60 * 1000) {
    return cachedJwt;
  }
  if (cachedKeyPath !== keyPath || !cachedKeyPem) {
    cachedKeyPem = fs.readFileSync(keyPath, 'utf8');
    cachedKeyPath = keyPath;
  }
  const iat = Math.floor(nowMs / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'ES256', kid: keyId }));
  const claims = base64UrlEncode(JSON.stringify({ iss: teamId, iat }));
  const signingInput = `${header}.${claims}`;
  const sig = crypto.sign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: cachedKeyPem,
    dsaEncoding: 'ieee-p1363',
  });
  cachedJwt = `${signingInput}.${base64UrlEncode(sig)}`;
  cachedJwtIssuedAtMs = nowMs;
  return cachedJwt;
}

export async function sendApnsAlert(params: {
  deviceId: string;
  deviceToken: string;
  title: string;
  body: string;
  alertId: string;
}): Promise<ApnsSendResult> {
  if (!isApnsConfigured()) {
    console.log('[alerts] APNs not configured — skipped push for alert', params.alertId);
    return { sent: false, reason: 'not_configured' };
  }

  const { topic, host } = getApnsConfig();
  let jwt: string;
  try {
    jwt = getApnsJwt();
  } catch (err: any) {
    console.warn('[alerts] APNs JWT signing failed:', err?.message || err);
    return { sent: false, reason: 'jwt_error' };
  }

  const payload = JSON.stringify({
    aps: {
      alert: {
        title: params.title,
        body: params.body,
      },
      sound: 'default',
      'thread-id': 'price-alerts',
    },
    alertId: params.alertId,
  });

  return await new Promise<ApnsSendResult>((resolve) => {
    let settled = false;
    const finish = (res: ApnsSendResult) => {
      if (!settled) {
        settled = true;
        resolve(res);
      }
    };

    const client = http2.connect(`https://${host}`);
    client.setTimeout(10000, () => {
      try {
        client.close();
      } catch {}
      finish({ sent: false, reason: 'timeout' });
    });

    client.on('error', (err) => {
      console.warn('[alerts] APNs HTTP/2 connection error:', err?.message || err);
      try {
        client.close();
      } catch {}
      finish({ sent: false, reason: 'connection_error' });
    });

    const req = client.request({
      ':method': 'POST',
      ':path': `/3/device/${params.deviceToken}`,
      authorization: `bearer ${jwt}`,
      'apns-topic': topic,
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'content-type': 'application/json',
    });

    let status = 0;
    let bodyBuf = '';

    req.setEncoding('utf8');
    req.on('response', (headers) => {
      status = Number(headers[':status'] || 0);
    });
    req.on('data', (chunk) => {
      bodyBuf += chunk;
    });
    req.on('end', () => {
      try {
        client.close();
      } catch {}

      if (status >= 200 && status < 300) {
        finish({ sent: true, status });
        return;
      }

      let reason = '';
      try {
        const parsed = JSON.parse(bodyBuf);
        reason = typeof parsed?.reason === 'string' ? parsed.reason : '';
      } catch {}

      if (status === 410 || reason === 'BadDeviceToken' || reason === 'Unregistered') {
        try {
          disableDevice(params.deviceId);
        } catch {}
      }

      console.warn('[alerts] APNs rejected push:', { status, reason, alertId: params.alertId });
      finish({ sent: false, status, reason: reason || `http_${status}` });
    });
    req.on('error', (err) => {
      try {
        client.close();
      } catch {}
      finish({ sent: false, reason: err?.message || 'request_error' });
    });

    req.end(payload);
  });
}
