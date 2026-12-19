import type {
  CountryGoldSnapshot,
  EgyptLocalSnapshot,
  HistoryPoint,
  MetalsSnapshot,
  ServerPriceAlert,
} from './types';

export const API_ORIGIN = 'https://goldpulselive.com';

async function fetchJson<T>(path: string, init?: RequestInit, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_ORIGIN}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP_${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchMetals(): Promise<MetalsSnapshot> {
  return fetchJson<MetalsSnapshot>('/api/markets/metals');
}

export async function fetchEgyptLocal(): Promise<EgyptLocalSnapshot> {
  return fetchJson<EgyptLocalSnapshot>('/api/markets/egypt-local-gold');
}

export async function fetchCountryGold(slug: string): Promise<CountryGoldSnapshot> {
  return fetchJson<CountryGoldSnapshot>(`/api/markets/gold-country/${encodeURIComponent(slug)}`);
}

export async function fetchBtcSpot(): Promise<{ priceUsd: number; change24h: number } | null> {
  try {
    const data = await fetchJson<any>('/api/markets/crypto');
    const arr = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.coins) ? data.coins : [];
    const btc = arr.find((x: any) => String(x?.symbol || x?.id || '').toUpperCase().includes('BTC') || String(x?.id || '').toLowerCase() === 'bitcoin');
    if (!btc) return null;
    const priceUsd = Number(btc.price ?? btc.priceUsd ?? btc.current_price ?? 0);
    const change24h = Number(btc.changePercent24h ?? btc.change24h ?? btc.price_change_percentage_24h ?? 0);
    return priceUsd > 0 ? { priceUsd, change24h } : null;
  } catch {
    return null;
  }
}

export async function fetchGoldHistory(symbol = 'XAU/USD', range = '1W'): Promise<HistoryPoint[]> {
  try {
    const data = await fetchJson<any>(
      `/api/markets/history?symbol=${encodeURIComponent(symbol)}&range=${encodeURIComponent(range)}&currency=USD&unit=ounce`
    );
    const rows = Array.isArray(data?.points) ? data.points : Array.isArray(data?.history) ? data.history : Array.isArray(data) ? data : [];
    return rows
      .map((p: any) => ({
        time: String(p.time || p.date || p.timestamp || ''),
        price: Number(p.price ?? p.close ?? p.value ?? 0),
      }))
      .filter((p: HistoryPoint) => Number.isFinite(p.price) && p.price > 0);
  } catch {
    return [];
  }
}

export function reportIosDiagnostic(code: string, message: string): void {
  try {
    void fetch(`${API_ORIGIN}/api/diagnostics/client-health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        platform: 'ios',
        appVersion: '1.0.0',
        events: [
          {
            type: 'react_boundary',
            code: String(code).slice(0, 48),
            message: String(message).slice(0, 160),
            ts: Date.now(),
          },
        ],
      }),
    }).catch(() => {});
  } catch {
    // non-blocking
  }
}

export async function registerIosPushDevice(token: string, lang: 'ar' | 'en', authToken?: string): Promise<string | null> {
  try {
    let tz = 'Africa/Cairo';
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
    } catch {
      // default
    }
    const res = await fetchJson<{ ok: boolean; deviceId: string }>('/api/alerts/devices/register', {
      method: 'POST',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      body: JSON.stringify({ platform: 'ios', token, lang, tz }),
    });
    return res?.ok && res?.deviceId ? res.deviceId : null;
  } catch {
    return null;
  }
}

export async function fetchServerAlerts(deviceId: string | null, authToken?: string): Promise<ServerPriceAlert[]> {
  if (!deviceId && !authToken) return [];
  const res = await fetchJson<{ ok: boolean; alerts: ServerPriceAlert[] }>('/api/alerts/price', {
    headers: {
      ...(deviceId ? { 'X-GP-Device': deviceId } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
  });
  return Array.isArray(res?.alerts) ? res.alerts : [];
}

export async function createServerAlert(
  payload: Omit<ServerPriceAlert, 'id' | 'active' | 'createdAt' | 'lastTriggeredAt'>,
  deviceId: string | null,
  authToken?: string
): Promise<ServerPriceAlert> {
  const res = await fetchJson<{ ok: boolean; alert: ServerPriceAlert }>('/api/alerts/price', {
    method: 'POST',
    headers: {
      ...(deviceId ? { 'X-GP-Device': deviceId } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res?.ok || !res.alert) throw new Error('ALERT_CREATE_FAILED');
  return res.alert;
}

export async function toggleServerAlert(
  id: string,
  active: boolean,
  deviceId: string | null,
  authToken?: string
): Promise<void> {
  await fetchJson(`/api/alerts/price/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      ...(deviceId ? { 'X-GP-Device': deviceId } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify({ active }),
  });
}

export async function deleteServerAlert(
  id: string,
  deviceId: string | null,
  authToken?: string
): Promise<void> {
  await fetchJson(`/api/alerts/price/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      ...(deviceId ? { 'X-GP-Device': deviceId } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
  });
}

export async function linkAlertsToUser(deviceId: string, authToken: string): Promise<void> {
  try {
    await fetchJson('/api/alerts/link-user', {
      method: 'POST',
      headers: {
        'X-GP-Device': deviceId,
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ deviceId }),
    });
  } catch {
    // non-blocking
  }
}

export async function deleteUserAccountServer(params: {
  idToken: string;
  appleAuthCode?: string;
}): Promise<{ ok: boolean; code?: string; error?: string }> {
  try {
    const res = await fetch(`${API_ORIGIN}/api/account/delete-with-firebase`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.idToken}`,
      },
      body: JSON.stringify({
        confirmationText: 'DELETE',
        reason: 'ios_in_app',
        source: 'in_app',
        clientWillDeleteFirebaseAuth: true,
        firebaseIdToken: params.idToken,
        ...(params.appleAuthCode ? { appleAuthorizationCode: params.appleAuthCode } : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    return {
      ok: res.ok && data?.success !== false,
      code: data?.code,
      error: data?.error,
    };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}
