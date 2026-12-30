// Centralized GoldPulse Live (نبض الذهب مباشر) Application Configuration
const DYNAMIC_APP_URL =
  (typeof process !== 'undefined' &&
    (process.env.APP_URL || process.env.PUBLIC_APP_URL || process.env.VITE_APP_URL)) ||
  'https://goldpulselive.com';

export const APP_CONFIG = {
  APP_NAME: 'نبض الذهب مباشر',
  APP_NAME_EN: 'GoldPulse Live',
  STORE_APP_NAME_AR: 'نبض الذهب مباشر - سعر الذهب بالثانية',
  STORE_APP_NAME_EN: 'Gold Pulse Live - Gold price',
  OFFICIAL_SITE_NAME: 'نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات',
  PRIMARY_BRAND_HEADLINE: 'نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات',
  SITE_ALTERNATE_NAMES: [
    'نبض الذهب مباشر - سعر الذهب بالثانية',
    'Gold Pulse Live - Gold price',
    'نبض الذهب مباشر',
    'نبض الذهب',
    'سعر الذهب لحظة بلحظة في مصر والسعودية والإمارات',
    'GoldPulse Live',
    'GoldPulse',
    'goldpulselive.com',
  ],
  APP_URL: DYNAMIC_APP_URL,
  PRIMARY_DOMAIN: 'goldpulselive.com',
  PRODUCTION_BASE_URL: 'https://goldpulselive.com',

  // Official Communication & Support Emails
  SUPPORT_EMAIL: 'support@goldpulselive.com',
  NO_REPLY_EMAIL: 'no-reply@goldpulselive.com',
  PAYMENT_EMAIL: 'support@goldpulselive.com',
  ADMIN_EMAIL: 'admin@goldpulselive.com',
  HELLO_EMAIL: 'hello@goldpulselive.com',

  // Official Socials & Links
  TELEGRAM_CHANNEL: 'https://t.me/goldpulselive',
  WHATSAPP_SUPPORT: 'https://wa.me/201000000000',
  ANDROID_PACKAGE_ID: 'com.goldpulselive.live',
  IOS_BUNDLE_ID: 'com.goldpulselive.live',
  HUAWEI_PACKAGE_ID: 'com.goldpulselive.live',
  GOOGLE_PLAY_URL:
    import.meta.env.VITE_STORE_CHANNEL === 'appstore'
      ? 'https://goldpulselive.com'
      : 'https://play.google.com/store/apps/details?id=com.goldpulselive.live',
  APPLE_APP_STORE_URL: 'https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095',
  HUAWEI_APPGALLERY_URL: 'https://goldpulselive.com/downloads',
  OFFICIAL_LOGO_URL: 'https://goldpulselive.com/brand/goldpulselive-emblem.png',

  // Helper method to get canonical absolute URL
  getCanonicalUrl: (path: string = '') => {
    const baseUrl =
      (typeof process !== 'undefined' &&
        (process.env.APP_URL || process.env.PUBLIC_APP_URL || process.env.VITE_APP_URL)) ||
      'https://goldpulselive.com';
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${baseUrl.replace(/\/$/, '')}${cleanPath}`;
  },

  // Helper method to get webhook URL dynamically
  getWebhookUrl: (provider: string) => {
    const baseUrl =
      (typeof process !== 'undefined' &&
        (process.env.APP_URL || process.env.PUBLIC_APP_URL || process.env.VITE_APP_URL)) ||
      'https://goldpulselive.com';
    const cleanBase = baseUrl.replace(/\/$/, '');
    return `${cleanBase}/api/webhooks/${provider}`;
  },
};

export default APP_CONFIG;
