import { isForbiddenSiblingAdIdentifier } from './admobConfig';

/**
 * Isolated Yandex Mobile Ads SDK 8.8.x Hybrid Configuration for «نبض الذهب مباشر» (`com.goldpulselive.live`)
 * Account Publisher Client ID: 336729685
 *
 * Security & Isolation Rules:
 *  - NEVER reuses `20572516` or `R-M-20572516-*` from sibling apps.
 *  - Production `R-M-*` units for `com.goldpulselive.live` (Android & iOS) are loaded dynamically from
 *    `/api/ads/runtime-networks-config` (editable live from `/admin` without app rebuild).
 *  - Yandex does not support ECDSA SSV, so wallet token minting remains strictly AdMob-SSV only.
 */

export const YANDEX_PUBLISHER_CLIENT_ID = '336729685';
export const YANDEX_APP_ID = '20777335';
export const YANDEX_IOS_APP_ID = '20777337';
export const YANDEX_SDK_MAVEN_COORDINATE = 'com.yandex.android:mobileads:8.8.0';

export const YANDEX_PRODUCTION_AD_UNITS = {
  banner: 'R-M-20777335-1',
  native: 'R-M-20777335-5',
  rewarded: 'R-M-20777335-4',
  interstitial: 'R-M-20777335-3',
  appOpen: 'R-M-20777335-2',
} as const;

export const YANDEX_DEMO_AD_UNITS = {
  banner: 'demo-banner-yandex',
  native: 'demo-native-content-yandex',
  rewarded: 'demo-rewarded-yandex',
  interstitial: 'demo-interstitial-yandex',
  appOpen: 'demo-appopenad-yandex',
} as const;

export type YandexAdFormatKey = keyof typeof YANDEX_PRODUCTION_AD_UNITS;

export function isValidYandexProductionUnitId(unitId?: string | null): boolean {
  if (!unitId) return false;
  const clean = unitId.trim();
  if (isForbiddenSiblingAdIdentifier(clean)) return false;
  return /^R-M-\d{5,14}-\d{1,5}$/.test(clean);
}

export function isYandexDemoUnitId(unitId?: string | null): boolean {
  if (!unitId) return false;
  const clean = unitId.trim().toLowerCase();
  return clean.startsWith('demo-') && clean.endsWith('-yandex');
}

export function resolveEffectiveYandexUnitId(
  format: YandexAdFormatKey,
  useDemoAds: boolean,
  runtimeOverrides?: Partial<Record<YandexAdFormatKey, string>> | null
): string {
  if (useDemoAds) return YANDEX_DEMO_AD_UNITS[format];
  const candidate = String(runtimeOverrides?.[format] || YANDEX_PRODUCTION_AD_UNITS[format] || '').trim();
  return isValidYandexProductionUnitId(candidate) ? candidate : '';
}
