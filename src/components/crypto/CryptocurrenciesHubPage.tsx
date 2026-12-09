import React, { useEffect, useMemo, useState } from 'react';
import { Search, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, RefreshCw, Clock } from 'lucide-react';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { APP_CONFIG } from '../../config/appConfig';
import { InContentNativeAd } from '../ads/InContentNativeAd';

export interface CryptoCoin {
  slug: string;
  symbol: string;
  name: string;
  nameAr?: string;
  logo?: string;
  rank: number;
  price: number;
  change24h: number;
  volume24h: number;
  marketCap: number;
  category?: string;
}

export const num = (v: any): number => {
  const n = typeof v === 'string' ? parseFloat(v.replace(/[^0-9.\-eE]/g, '')) : Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const normalizeCoin = (c: any, i = 0): CryptoCoin => ({
  slug: String(c.slug || c.coingeckoId || c.id || c.symbol || '').toLowerCase(),
  symbol: String(c.symbol || '').toUpperCase(),
  name: c.name || c.nameEn || c.symbol || '',
  nameAr: c.nameAr,
  logo: c.logo || c.image,
  rank: num(c.rank ?? c.marketCapRank ?? i + 1),
  price: num(c.price ?? c.currentPrice ?? c.current_price),
  change24h: num(c.change24h ?? c.changePercent ?? c.priceChangePercentage24h ?? c.price_change_percentage_24h),
  volume24h: num(c.volume24h ?? c.volume ?? c.totalVolume ?? c.total_volume),
  marketCap: num(c.marketCap ?? c.market_cap),
  category: c.category,
});

export const fmtPrice = (n: number) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: n < 1 ? 4 : 2, maximumFractionDigits: n < 1 ? 6 : 2 });
export const fmtBig = (n: number) => {
  if (!n) return '—';
  const a = Math.abs(n);
  if (a >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  return `$${n.toLocaleString('en-US')}`;
};

export const Delta: React.FC<{ v: number }> = ({ v }) => {
  const up = v >= 0;
  return (
    <span className={`inline-flex items-center gap-1 font-mono text-xs font-bold ${up ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'}`} dir="ltr">
      {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {up ? '+' : ''}{v.toFixed(2)}%
    </span>
  );
};

const CATEGORIES: { id: string; labelAr: string; labelEn: string }[] = [
  { id: '', labelAr: 'الكل', labelEn: 'All' },
  { id: 'layer-1', labelAr: 'Layer 1', labelEn: 'Layer 1' },
  { id: 'layer-2', labelAr: 'Layer 2', labelEn: 'Layer 2' },
  { id: 'defi', labelAr: 'DeFi', labelEn: 'DeFi' },
  { id: 'exchange', labelAr: 'Exchange', labelEn: 'Exchange' },
  { id: 'stablecoins', labelAr: 'Stablecoins', labelEn: 'Stablecoins' },
  { id: 'ai', labelAr: 'AI', labelEn: 'AI' },
  { id: 'meme', labelAr: 'Meme', labelEn: 'Meme' },
  { id: 'payments', labelAr: 'Payments', labelEn: 'Payments' },
];
const SORTS = [
  { id: 'market_cap', labelAr: 'القيمة السوقية', labelEn: 'Market Cap' },
  { id: 'price', labelAr: 'السعر', labelEn: 'Price' },
  { id: 'change_24h', labelAr: 'تغير 24س', labelEn: '24h Change' },
  { id: 'volume_24h', labelAr: 'حجم 24س', labelEn: '24h Volume' },
];
const LIMIT = 20;

interface Props { onNavigate?: (path: string) => void }

export const CryptocurrenciesHubPage: React.FC<Props> = ({ onNavigate }) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('market_cap');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<CryptoCoin[]>([]);
  const [all, setAll] = useState<CryptoCoin[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [sourceName, setSourceName] = useState<string>('');

  const go = (path: string) => {
    const localized = buildLocalizedPath(path, language);
    if (onNavigate) return onNavigate(localized);
    window.history.pushState({}, '', localized);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    updateHeadMetaData({
      title: isAr
        ? 'العملات المشفرة - أسعار أكثر من 100 عملة رقمية'
        : 'Cryptocurrencies - Live Prices for 100+ Digital Assets',
      description: isAr
        ? 'مركز أسواق العملات المشفرة: الأسعار، القيمة السوقية، حجم التداول والتغير اليومي لأكبر العملات الرقمية.'
        : 'Cryptocurrency market hub: live prices, market cap, 24h volume, and daily performance for top digital assets.',
      canonicalUrl: `${base}${buildLocalizedPath('/cryptocurrencies', language)}`,
      lang: language,
    });
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) robots.setAttribute('content', 'index,follow');
  }, [language, isAr]);

  useEffect(() => {
    const t = setTimeout(() => { setQ(search.trim()); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const load = async (signal?: AbortSignal) => {
    setLoading(true);
    setError(false);
    try {
      const p = new URLSearchParams({ search: q, category, sort, page: String(page), limit: String(LIMIT) });
      const r = await fetch(`/api/markets/cryptocurrencies?${p}`, { signal });
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json();
      const list: any[] = Array.isArray(d) ? d : d.items || d.coins || d.data || [];
      setRows(list.map(normalizeCoin));
      setTotal(num(d.total ?? d.totalItems ?? d.pagination?.total) || list.length);
      if (d.updatedAt) setUpdatedAt(String(d.updatedAt));
      setIsStale(Boolean(d.stale));
      if (d.source) setSourceName(String(d.source));
    } catch (e: any) {
      if (e?.name !== 'AbortError') setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const ac = new AbortController();
    load(ac.signal);
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, category, sort, page]);

  // Full set for top cards / summary
  useEffect(() => {
    fetch('/api/markets/cryptocurrencies?limit=120&sort=market_cap')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const list: any[] = Array.isArray(d) ? d : d.items || d.coins || d.data || [];
        setAll(list.map(normalizeCoin));
        if (d.updatedAt && !updatedAt) setUpdatedAt(String(d.updatedAt));
        if (typeof d.stale === 'boolean') setIsStale(d.stale);
      })
      .catch(() => {});
  }, []);

  const base = all.length ? all : rows;
  const gainers = useMemo(() => [...base].sort((a, b) => b.change24h - a.change24h).slice(0, 5), [base]);
  const losers = useMemo(() => [...base].sort((a, b) => a.change24h - b.change24h).slice(0, 5), [base]);
  const traded = useMemo(() => [...base].sort((a, b) => b.volume24h - a.volume24h).slice(0, 5), [base]);
  const totalCap = base.reduce((s, c) => s + c.marketCap, 0);
  const totalVol = base.reduce((s, c) => s + c.volume24h, 0);
  const btc = base.find((c) => c.slug === 'bitcoin');
  const pages = Math.max(1, Math.ceil(total / LIMIT));

  const MiniList: React.FC<{ title: string; items: CryptoCoin[]; metric: 'change' | 'volume' }> = ({ title, items, metric }) => (
    <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 min-w-0">
      <h2 className="text-sm font-black text-white mb-3">{title}</h2>
      <ul className="space-y-1">
        {items.map((c) => (
          <li key={c.slug}>
            <button onClick={() => go(`/cryptocurrencies/${c.slug}`)} className="w-full flex items-center justify-between gap-2 py-1.5 hover:bg-white/[0.04] rounded-lg px-1 text-right cursor-pointer">
              <span className="flex items-center gap-2 min-w-0">
                {c.logo && <img src={c.logo} alt="" className="w-5 h-5 rounded-full shrink-0" loading="lazy" />}
                <span className="text-xs font-bold text-white truncate">{c.name}</span>
                <span className="text-[10px] font-mono text-[#8A8F99]">{c.symbol}</span>
              </span>
              {metric === 'change' ? <Delta v={c.change24h} /> : <span className="text-xs font-mono text-[#D4D7DE]" dir="ltr">{fmtBig(c.volume24h)}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  const formattedUpdatedAt = updatedAt
    ? new Date(updatedAt).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', { dateStyle: 'short', timeStyle: 'short' })
    : '—';

  return (
    <div className="space-y-6 pb-16 w-full max-w-full overflow-x-hidden" dir={isAr ? 'rtl' : 'ltr'}>
      <nav className="text-xs text-[#8A8F99] pt-2 flex gap-2">
        <button onClick={() => go('/')} className="hover:text-white cursor-pointer">{isAr ? 'الرئيسية' : 'Home'}</button>
        <span>/</span>
        <span className="font-bold text-white">{isAr ? 'العملات المشفرة' : 'Cryptocurrencies'}</span>
      </nav>

      <header className="rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            {isAr ? 'أسعار العملات المشفرة' : 'Cryptocurrency Prices'}
          </h1>

          {/* Real updatedAt timestamp and honest stale / live status badge */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${
                isStale
                  ? 'bg-[#111115] border-white/15 text-[#B0B5BF]'
                  : 'bg-[#111115] border-[#C9A24B]/40 text-[#D4D7DE]'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isStale ? 'bg-[#8A8F99]' : 'bg-[#C9A24B] animate-pulse'}`} />
              <span>{isStale ? (isAr ? 'بيانات قديمة (Stale)' : 'Stale') : (isAr ? 'تحديث مباشر (Live)' : 'Live')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-white/10 text-[11px] font-mono text-[#D4D7DE]">
              <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{formattedUpdatedAt}</span>
              {sourceName && <span className="text-[#8A8F99]">· {sourceName}</span>}
            </span>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[#8A8F99] mt-2 max-w-2xl leading-relaxed">
          {isAr
            ? 'بيانات السوق لأكبر العملات الرقمية: السعر، القيمة السوقية، حجم التداول والتغير خلال 24 ساعة.'
            : 'Market data for top digital assets: live price, market cap, 24h trading volume, and daily change.'}
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          {[
            [isAr ? 'القيمة السوقية الإجمالية' : 'Total Market Cap', fmtBig(totalCap)],
            [isAr ? 'حجم التداول 24س' : '24h Volume', fmtBig(totalVol)],
            [isAr ? 'هيمنة البيتكوين' : 'BTC Dominance', totalCap && btc ? `${((btc.marketCap / totalCap) * 100).toFixed(1)}%` : '—'],
            [isAr ? 'عدد العملات' : 'Coins Tracked', String(total || base.length || '—')],
          ].map(([l, v]) => (
            <div key={l} className="bg-[#111115] border border-white/10 rounded-xl p-3 min-w-0">
              <div className="text-[10px] text-[#8A8F99]">{l}</div>
              <div className="text-base sm:text-lg font-black font-mono text-white truncate" dir="ltr">{v}</div>
            </div>
          ))}
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MiniList title={isAr ? 'الأكثر ارتفاعاً' : 'Top Gainers'} items={gainers} metric="change" />
        <MiniList title={isAr ? 'الأكثر انخفاضاً' : 'Top Losers'} items={losers} metric="change" />
        <MiniList title={isAr ? 'الأكثر تداولاً' : 'Most Traded'} items={traded} metric="volume" />
      </section>

      <InContentNativeAd
        slotKey="page:crypto-hub:slot-1"
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className={`absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8F99]`} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'ابحث عن عملة (اسم أو رمز)...' : 'Search coin by name or symbol...'}
              aria-label={isAr ? 'بحث' : 'Search'}
              className={`w-full ${isAr ? 'pr-10 pl-3' : 'pl-10 pr-3'} py-2.5 bg-[#0B0B0F] border border-white/15 rounded-xl text-sm text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]`}
            />
          </div>
          <select
            value={sort}
            onChange={(e) => { setSort(e.target.value); setPage(1); }}
            aria-label={isAr ? 'ترتيب' : 'Sort'}
            className="bg-[#0B0B0F] border border-white/15 rounded-xl text-sm text-white px-3 py-2.5"
          >
            {SORTS.map((s) => <option key={s.id} value={s.id}>{isAr ? s.labelAr : s.labelEn}</option>)}
          </select>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={category === c.id}
              onClick={() => { setCategory(c.id); setPage(1); }}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${category === c.id ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]' : 'bg-[#0B0B0F] text-[#B0B5BF] border-white/10 hover:border-[#C9A24B]/50 hover:text-white'}`}
            >
              {isAr ? c.labelAr : c.labelEn}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="bg-[#111115] border border-white/15 text-[#D4D7DE] text-xs rounded-xl p-3 flex items-center justify-between">
          <span>{isAr ? 'تعذر تحميل بيانات العملات.' : 'Unable to load cryptocurrency prices.'}</span>
          <button onClick={() => load()} className="flex items-center gap-1 font-bold text-white hover:underline cursor-pointer">
            <RefreshCw className="w-3 h-3" />
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      )}

      {/* Desktop table */}
      <div className="hidden md:block bg-[#0B0B0F] border border-white/10 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm table-fixed">
          <thead className="bg-[#111115] text-[#8A8F99] text-xs">
            <tr>
              <th className={`p-3 ${isAr ? 'text-right' : 'text-left'} w-12`}>#</th>
              <th className={`p-3 ${isAr ? 'text-right' : 'text-left'}`}>{isAr ? 'العملة' : 'Coin'}</th>
              <th className="p-3 text-left">{isAr ? 'السعر' : 'Price'}</th>
              <th className="p-3 text-left w-24">{isAr ? '24س' : '24h'}</th>
              <th className="p-3 text-left">{isAr ? 'حجم 24س' : '24h Volume'}</th>
              <th className="p-3 text-left">{isAr ? 'القيمة السوقية' : 'Market Cap'}</th>
            </tr>
          </thead>
          <tbody className={loading ? 'opacity-50' : ''}>
            {rows.map((c) => (
              <tr key={c.slug} onClick={() => go(`/cryptocurrencies/${c.slug}`)} className="border-t border-white/10 hover:bg-white/[0.03] cursor-pointer">
                <td className="p-3 text-[#8A8F99] font-mono text-xs">{c.rank}</td>
                <td className="p-3">
                  <a href={buildLocalizedPath(`/cryptocurrencies/${c.slug}`, language)} onClick={(e) => { e.preventDefault(); go(`/cryptocurrencies/${c.slug}`); }} className="flex items-center gap-2 min-w-0">
                    {c.logo && <img src={c.logo} alt="" className="w-6 h-6 rounded-full shrink-0" loading="lazy" />}
                    <span className="font-bold text-white truncate">{c.name}</span>
                    <span className="text-[10px] font-mono text-[#8A8F99]">{c.symbol}</span>
                  </a>
                </td>
                <td className="p-3 text-left font-mono text-white" dir="ltr">{fmtPrice(c.price)}</td>
                <td className="p-3 text-left"><Delta v={c.change24h} /></td>
                <td className="p-3 text-left font-mono text-[#D4D7DE]" dir="ltr">{fmtBig(c.volume24h)}</td>
                <td className="p-3 text-left font-mono text-[#D4D7DE]" dir="ltr">{fmtBig(c.marketCap)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className={`md:hidden space-y-2 ${loading ? 'opacity-50' : ''}`}>
        {rows.map((c) => (
          <button key={c.slug} onClick={() => go(`/cryptocurrencies/${c.slug}`)} className="w-full text-right bg-[#0B0B0F] border border-white/10 rounded-xl p-3 space-y-2 cursor-pointer">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-mono text-[#8A8F99]">#{c.rank}</span>
                {c.logo && <img src={c.logo} alt="" className="w-6 h-6 rounded-full shrink-0" loading="lazy" />}
                <span className="font-bold text-white text-sm truncate">{c.name}</span>
                <span className="text-[10px] font-mono text-[#8A8F99]">{c.symbol}</span>
              </span>
              <Delta v={c.change24h} />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono font-bold text-white" dir="ltr">{fmtPrice(c.price)}</span>
              <span className="font-mono text-[#8A8F99] truncate" dir="ltr">MC {fmtBig(c.marketCap)}</span>
            </div>
          </button>
        ))}
      </div>

      {!loading && !error && rows.length === 0 && (
        <div className="text-center text-sm text-[#8A8F99] py-10">
          {isAr ? 'لا توجد عملات مطابقة للبحث.' : 'No cryptocurrencies matched your search.'}
        </div>
      )}

      <div className="flex items-center justify-center gap-3">
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="p-2 rounded-lg bg-[#0B0B0F] border border-white/15 text-white disabled:opacity-30 cursor-pointer" aria-label={isAr ? 'السابق' : 'Previous'}>
          <ChevronRight className="w-4 h-4" />
        </button>
        <span className="text-xs font-mono text-[#D4D7DE]">{page} / {pages}</span>
        <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="p-2 rounded-lg bg-[#0B0B0F] border border-white/15 text-white disabled:opacity-30 cursor-pointer" aria-label={isAr ? 'التالي' : 'Next'}>
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      <InContentNativeAd
        slotKey="page:crypto-hub:slot-2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />
    </div>
  );
};

export default CryptocurrenciesHubPage;
