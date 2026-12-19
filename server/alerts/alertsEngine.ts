import { extractKaratSellPrice } from '../../src/ios/priceMath';
import { getIosCountry } from '../../src/ios/countries';
import type { CountryGoldSnapshot, EgyptLocalSnapshot, MetalsSnapshot } from '../../src/ios/types';
import { getActiveAlertsWithDevices, updateAlertAfterEval } from './alertsDb';
import { sendApnsAlert } from './apnsSender';

let engineTimer: NodeJS.Timeout | null = null;
let evalRunning = false;

function getLocalOrigin(): string {
  const port = Number(process.env.PORT || 3010);
  return `http://127.0.0.1:${Number.isFinite(port) && port > 0 ? port : 3010}`;
}

async function fetchLocalJson<T>(pathAndQuery: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(`${getLocalOrigin()}${pathAndQuery}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function getLocalDateAndHour(now: Date, tz: string): { dateKey: string; hour: number } {
  const safeTz = (() => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(now);
      return tz;
    } catch {
      return 'Africa/Cairo';
    }
  })();

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hourNum = parseInt(map.hour || '0', 10);
  return {
    dateKey: `${map.year || '1970'}-${map.month || '01'}-${map.day || '01'}`,
    hour: Number.isFinite(hourNum) ? hourNum % 24 : 0,
  };
}

function formatNum(val: number, decimals = 0): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function buildPushText(params: {
  lang: 'ar' | 'en';
  countrySlug: string;
  targetType: string;
  targetKey: string;
  condition: string;
  targetValue: number;
  pctThreshold: number | null;
  currentPrice: number;
}): { title: string; body: string } {
  const c = getIosCountry(params.countrySlug);
  const isAr = params.lang !== 'en';
  const isAsset = params.targetType === 'asset' || params.targetKey.includes('/');
  const unit = isAsset ? 'USD' : isAr ? c.symbolAr : c.symbolEn;
  const decimals = isAsset ? (params.targetKey === 'BTC/USD' ? 0 : 2) : c.decimals;
  const targetLabel = isAsset
    ? params.targetKey
    : params.targetKey === 'pound'
    ? isAr
      ? 'الجنيه الذهب'
      : 'Gold Pound'
    : isAr
    ? `عيار ${params.targetKey}`
    : `${params.targetKey}K`;

  const nowStr = formatNum(params.currentPrice, decimals);
  const targetStr = formatNum(params.targetValue, decimals);

  if (params.condition === 'daily_summary') {
    return isAr
      ? {
          title: `ملخص الذهب اليومي — ${c.nameAr}`,
          body: `${targetLabel} الآن ${nowStr} ${unit}`,
        }
      : {
          title: `Daily Gold Summary — ${c.nameEn}`,
          body: `${targetLabel} is now ${nowStr} ${unit}`,
        };
  }

  if (params.condition === 'pct_change') {
    return isAr
      ? {
          title: `تنبيه تغيّر السعر — ${c.nameAr}`,
          body: `${targetLabel} تحرّك بنسبة ${params.pctThreshold ?? 2}% — السعر الآن ${nowStr} ${unit}`,
        }
      : {
          title: `Price Move Alert — ${c.nameEn}`,
          body: `${targetLabel} moved ${params.pctThreshold ?? 2}% — now ${nowStr} ${unit}`,
        };
  }

  if (params.condition === 'above') {
    return isAr
      ? {
          title: `نبض الذهب مباشر — ${c.nameAr}`,
          body: `${targetLabel} في ${c.nameAr} تجاوز ${targetStr} ${unit} — السعر الآن ${nowStr}`,
        }
      : {
          title: `GoldPulse Live — ${c.nameEn}`,
          body: `${targetLabel} in ${c.nameEn} rose above ${targetStr} ${unit} — now ${nowStr}`,
        };
  }

  return isAr
    ? {
        title: `نبض الذهب مباشر — ${c.nameAr}`,
        body: `${targetLabel} في ${c.nameAr} نزل إلى ${nowStr} ${unit} (الهدف ${targetStr})`,
      }
    : {
        title: `GoldPulse Live — ${c.nameEn}`,
        body: `${targetLabel} in ${c.nameEn} dropped to ${nowStr} ${unit} (target ${targetStr})`,
      };
}

export async function runAlertsEvaluationOnce(): Promise<void> {
  if (evalRunning) return;
  evalRunning = true;
  try {
    const activeRows = getActiveAlertsWithDevices();
    if (activeRows.length === 0) return;

    const neededMetals = activeRows.some((a) => a.target_key === 'XAU/USD' || a.target_key === 'XAG/USD');
    const neededBtc = activeRows.some((a) => a.target_key === 'BTC/USD');
    const neededCountries = Array.from(
      new Set(activeRows.filter((a) => a.target_type === 'karat' || !a.target_key.includes('/')).map((a) => a.country))
    );

    const [metals, cryptoData] = await Promise.all([
      neededMetals ? fetchLocalJson<MetalsSnapshot>('/api/markets/metals') : Promise.resolve(null),
      neededBtc ? fetchLocalJson<any>('/api/markets/crypto') : Promise.resolve(null),
    ]);

    const egyptSnap = neededCountries.includes('egypt')
      ? await fetchLocalJson<EgyptLocalSnapshot>('/api/markets/egypt-local-gold')
      : null;

    const countrySnaps = new Map<string, CountryGoldSnapshot | null>();
    await Promise.all(
      neededCountries
        .filter((slug) => slug !== 'egypt')
        .map(async (slug) => {
          const snap = await fetchLocalJson<CountryGoldSnapshot>(
            `/api/markets/gold-country/${encodeURIComponent(slug)}`
          );
          countrySnaps.set(slug, snap);
        })
    );

    const btcList: any[] = Array.isArray(cryptoData)
      ? cryptoData
      : Array.isArray(cryptoData?.coins)
      ? cryptoData.coins
      : Array.isArray(cryptoData?.data)
      ? cryptoData.data
      : [];
    const btcRow = btcList.find((c) => /btc|bitcoin/i.test(String(c?.symbol || c?.id || '')));
    const btcPrice = Number(btcRow?.priceUsd ?? btcRow?.current_price ?? btcRow?.price ?? 0);

    const now = new Date();
    const nowMs = now.getTime();

    for (const alert of activeRows) {
      let currentPrice: number | null = null;
      if (alert.target_key === 'XAU/USD') {
        currentPrice = metals?.goldOunceUsd && metals.goldOunceUsd > 0 ? Number(metals.goldOunceUsd) : null;
      } else if (alert.target_key === 'XAG/USD') {
        currentPrice = metals?.silverOunceUsd && metals.silverOunceUsd > 0 ? Number(metals.silverOunceUsd) : null;
      } else if (alert.target_key === 'BTC/USD') {
        currentPrice = btcPrice > 0 ? btcPrice : null;
      } else {
        currentPrice = extractKaratSellPrice({
          countrySlug: alert.country,
          targetKey: alert.target_key,
          egypt: alert.country === 'egypt' ? egyptSnap : null,
          countryGold: countrySnaps.get(alert.country) || null,
        });
      }

      if (currentPrice == null || !Number.isFinite(currentPrice) || currentPrice <= 0) {
        continue;
      }

      const lastTriggeredMs = alert.last_triggered_at ? Date.parse(alert.last_triggered_at) : 0;
      const cooldownMs = Math.max(1, Number(alert.cooldown_min || 60)) * 60_000;
      const inCooldown = lastTriggeredMs > 0 && nowMs - lastTriggeredMs < cooldownMs;

      let shouldTrigger = false;
      let newBaseline: number | null = null;

      if (alert.condition === 'above') {
        const target = Number(alert.target_value || 0);
        if (target > 0) {
          if (alert.last_value == null) {
            shouldTrigger = currentPrice >= target;
          } else {
            shouldTrigger = alert.last_value < target && currentPrice >= target;
          }
        }
      } else if (alert.condition === 'below') {
        const target = Number(alert.target_value || 0);
        if (target > 0) {
          if (alert.last_value == null) {
            shouldTrigger = currentPrice <= target;
          } else {
            shouldTrigger = alert.last_value > target && currentPrice <= target;
          }
        }
      } else if (alert.condition === 'pct_change') {
        const pct = Math.max(0.1, Number(alert.pct_threshold ?? 2));
        if (!alert.baseline_price || alert.baseline_price <= 0) {
          newBaseline = currentPrice;
        } else {
          const movePct = (Math.abs(currentPrice - alert.baseline_price) / alert.baseline_price) * 100;
          if (movePct >= pct) {
            shouldTrigger = true;
            newBaseline = currentPrice;
          }
        }
      } else if (alert.condition === 'daily_summary') {
        const targetHour = Number(alert.summary_hour ?? 10);
        const tz = alert.device_tz || 'Africa/Cairo';
        const localNow = getLocalDateAndHour(now, tz);
        const localLast = lastTriggeredMs > 0 ? getLocalDateAndHour(new Date(lastTriggeredMs), tz) : null;
        if (localNow.hour === targetHour && (!localLast || localLast.dateKey !== localNow.dateKey)) {
          shouldTrigger = true;
        }
      }

      if (!shouldTrigger || (inCooldown && alert.condition !== 'daily_summary')) {
        updateAlertAfterEval({ id: alert.id, lastValue: currentPrice, triggered: false, newBaseline });
        continue;
      }

      const msg = buildPushText({
        lang: alert.device_lang === 'en' ? 'en' : 'ar',
        countrySlug: alert.country,
        targetType: alert.target_type,
        targetKey: alert.target_key,
        condition: alert.condition,
        targetValue: Number(alert.target_value || 0),
        pctThreshold: alert.pct_threshold,
        currentPrice,
      });

      if (alert.device_platform === 'ios') {
        const sendRes = await sendApnsAlert({
          deviceId: alert.device_id,
          deviceToken: alert.device_token,
          title: msg.title,
          body: msg.body,
          alertId: alert.id,
        });
        console.log(
          `[alerts] evaluated alert=${alert.id} target=${alert.country}/${alert.target_key} price=${currentPrice} cond=${alert.condition} sent=${sendRes.sent} reason=${sendRes.reason || 'ok'}`
        );
      } else {
        console.log(
          `[alerts] evaluated android alert=${alert.id} target=${alert.country}/${alert.target_key} price=${currentPrice}`
        );
      }

      updateAlertAfterEval({
        id: alert.id,
        lastValue: currentPrice,
        triggered: true,
        deactivate: alert.repeat_mode === 'once' && alert.condition !== 'daily_summary',
        newBaseline,
      });
    }
  } catch (err: any) {
    console.warn('[alerts] engine evaluation error:', err?.message || err);
  } finally {
    evalRunning = false;
  }
}

export function startAlertsEngine(): void {
  if (engineTimer) return;
  console.log('[alerts] starting server price alerts engine (30s interval)');
  engineTimer = setInterval(() => {
    void runAlertsEvaluationOnce();
  }, 30_000);
}

export function stopAlertsEngine(): void {
  if (engineTimer) {
    clearInterval(engineTimer);
    engineTimer = null;
  }
}
