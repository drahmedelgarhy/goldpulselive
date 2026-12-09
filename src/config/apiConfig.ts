// API Configuration for Live Market Data Providers
export const API_CONFIG = {
  // Free public endpoints & fallbacks
  COINGECKO_BASE: 'https://api.coingecko.com/api/v3',
  EXCHANGE_RATE_API: 'https://open.er-api.com/v6/latest/USD',
  POLLING_INTERVAL_MS: 5000, // 5 seconds live update rate
  ENABLE_LIVE_TICKER: true,
  TIMEOUT_MS: 10000,
  RETRY_ATTEMPTS: 3,
};
