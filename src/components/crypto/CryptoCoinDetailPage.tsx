import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, AlertTriangle, Clock } from 'lucide-react';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { APP_CONFIG } from '../../config/appConfig';
import { CryptoCoin, normalizeCoin, num, fmtBig, fmtPrice, Delta } from './CryptocurrenciesHubPage';
import { InContentNativeAd } from '../ads/InContentNativeAd';

interface Props { slug: string; onNavigate?: (path: string) => void }

interface Pt { t: number; o: number; h: number; l: number; c: number; v: number }

const normPoints = (arr: any): Pt[] => {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((p: any) => {
      if (Array.isArray(p)) {
        // [t, price] or [t,o,h,l,c,(v)]
        const t = num(p[0]);
        if (p.length >= 5) return { t, o: num(p[1]), h: num(p[2]), l: num(p[3]), c: num(p[4]), v: num(p[5]) };
        const c = num(p[1]);
        return { t, o: c, h: c, l: c, c, v: num(p[2]) };
      }
      const c = num(p.c ?? p.close ?? p.price ?? p.value);
      const t = typeof (p.t ?? p.time ?? p.date ?? p.timestamp) === 'string' ? Date.parse(p.t ?? p.time ?? p.date ?? p.timestamp) : num(p.t ?? p.time ?? p.date ?? p.timestamp);
      return { t, o: num(p.o ?? p.open ?? c), h: num(p.h ?? p.high ?? c), l: num(p.l ?? p.low ?? c), c, v: num(p.v ?? p.volume) };
    })
    .filter((p) => p.t && p.c)
    .map((p) => ({ ...p, t: p.t < 1e12 ? p.t * 1000 : p.t }))
    .sort((a, b) => a.t - b.t);
};

const RANGES = [
  { id: '24h', label: '24س', ms: 864e5 },
  { id: '7d', label: '7ي', ms: 7 * 864e5 },
  { id: '30d', label: '30ي', ms: 30 * 864e5 },
  { id: '90d', label: '90ي', ms: 90 * 864e5 },
  { id: '1y', label: '1س', ms: 365 * 864e5 },
  { id: 'all', label: 'الكل', ms: Infinity },
];

const Chart: React.FC<{ pts: Pt[] }> = ({ pts }) => {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 800, H = 280, VH = 60, PAD = 4;
  if (pts.length < 2) return <div className="h-64 flex items-center justify-center text-xs text-slate-500">لا تتوفر بيانات تاريخية لهذه الفترة</div>;
  const min = Math.min(...pts.map((p) => p.c)), max = Math.max(...pts.map((p) => p.c));
  const vmax = Math.max(...pts.map((p) => p.v), 1);
  const x = (i: number) => PAD + (i / (pts.length - 1)) * (W - 2 * PAD);
  const y = (v: number) => PAD + (1 - (v - min) / (max - min || 1)) * (H - VH - 2 * PAD - 8);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.c).toFixed(1)}`).join(' ');
  const up = pts[pts.length - 1].c >= pts[0].c;
  const col = up ? '#C9A24B' : '#8A8F99';
  const bw = Math.max(1, (W / pts.length) * 0.7);
  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const rel = (e.clientX - r.left) / r.width;
    setHover(Math.min(pts.length - 1, Math.max(0, Math.round(rel * (pts.length - 1)))));
  };
  const hp = hover != null ? pts[hover] : null;
  return (
    <div className="relative" dir="ltr">
      {hp && (
        <div className="absolute top-1 left-2 z-10 text-[11px] font-mono bg-[#111115]/95 border border-[#C9A24B]/40 rounded px-2 py-1 text-[#D4D7DE]">
          {new Date(hp.t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · {fmtPrice(hp.c)} · Vol {fmtBig(hp.v)}
        </div>
      )}
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto touch-none" onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label="الرسم البياني للسعر وحجم التداول">
        <defs>
          <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={col} stopOpacity="0.25" />
            <stop offset="1" stopColor={col} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${x(pts.length - 1)},${H - VH} L${x(0)},${H - VH} Z`} fill="url(#cg)" />
        <path d={line} fill="none" stroke={col} strokeWidth="1.8" />
        {pts.map((p, i) => (
          <rect key={i} x={x(i) - bw / 2} width={bw} y={H - (p.v / vmax) * (VH - 6)} height={(p.v / vmax) * (VH - 6)} fill="#52525b" opacity="0.6" />
        ))}
        {hp && <><line x1={x(hover!)} x2={x(hover!)} y1={0} y2={H} stroke="#C9A24B" strokeDasharray="3 3" /><circle cx={x(hover!)} cy={y(hp.c)} r="4" fill={col} /></>}
      </svg>
      <div className="flex justify-between text-[10px] font-mono text-zinc-500 px-1">
        <span>{fmtPrice(min)}</span><span>{fmtPrice(max)}</span>
      </div>
    </div>
  );
};

const FAQ = (n: string, s: string) => [
  { q: `ما هو سعر ${n} اليوم؟`, a: `يتم تحديث سعر ${n} (${s}) بشكل دوري في هذه الصفحة مع التغير خلال 24 ساعة و7 أيام وحجم التداول والقيمة السوقية.` },
  { q: `كيف يتم تحديد ترتيب ${n}؟`, a: `يعتمد الترتيب على القيمة السوقية، وهي السعر الحالي مضروباً في المعروض المتداول.` },
  { q: `هل ${n} استثمار آمن؟`, a: 'العملات المشفرة شديدة التقلب وتنطوي على مخاطر مرتفعة. المحتوى معلوماتي وليس نصيحة استثمارية.' },
];

const setRobots = (content: string) => {
  let el = document.querySelector('meta[name="robots"]');
  if (!el) { el = document.createElement('meta'); el.setAttribute('name', 'robots'); document.head.appendChild(el); }
  el.setAttribute('content', content);
};

export const CryptoCoinDetailPage: React.FC<Props> = ({ slug, onNavigate }) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const [data, setData] = useState<any>(null);
  const [feedMeta, setFeedMeta] = useState<{ updatedAt: string | null; stale: boolean; source: string }>({
    updatedAt: null,
    stale: false,
    source: '',
  });
  const [state, setState] = useState<'loading' | 'ok' | 'notfound' | 'error'>('loading');
  const [range, setRange] = useState('30d');
  const [similar, setSimilar] = useState<CryptoCoin[]>([]);

  const go = (path: string) => {
    const localized = buildLocalizedPath(path, language);
    if (onNavigate) return onNavigate(localized);
    window.history.pushState({}, '', localized);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  useEffect(() => {
    const ac = new AbortController();
    setState('loading');
    setData(null);
    fetch(`/api/markets/cryptocurrencies/${encodeURIComponent(slug)}`, { signal: ac.signal })
      .then(async (r) => {
        if (r.status === 404) return setState('notfound');
        if (!r.ok) throw new Error(String(r.status));
        const d = await r.json();
        if (!d || d.error || d.notFound) return setState('notfound');
        const baseObj = d.coin || d.data || d;
        setData({
          ...baseObj,
          history: d.history ?? baseObj.history,
          ohlcv: d.ohlcv ?? baseObj.ohlcv,
          chart: d.chart?.candles ?? d.chart ?? baseObj.chart,
          news: d.news ?? baseObj.news,
        });
        setFeedMeta({
          updatedAt: d.updatedAt ? String(d.updatedAt) : null,
          stale: Boolean(d.stale),
          source: d.source ? String(d.source) : '',
        });
        setState('ok');
      })
      .catch((e) => { if (e?.name !== 'AbortError') setState('error'); });
    return () => ac.abort();
  }, [slug]);

  const coin = useMemo(() => (data ? normalizeCoin(data) : null), [data]);

  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    if (state === 'notfound') {
      updateHeadMetaData({ title: 'العملة غير موجودة', description: 'العملة المطلوبة غير مدعومة.', noIndex: true, lang: language });
      setRobots('noindex,nofollow');
    } else if (state === 'ok' && coin) {
      const url = `${base}${buildLocalizedPath(`/cryptocurrencies/${coin.slug}`, language)}`;
      const faq = FAQ(coin.name, coin.symbol);
      updateHeadMetaData({
        title: `سعر ${coin.name} (${coin.symbol}) اليوم`,
        description: `سعر ${coin.name} الآن ${fmtPrice(coin.price)} مع التغير ${coin.change24h.toFixed(2)}% خلال 24 ساعة، القيمة السوقية وحجم التداول والرسم البياني.`,
        canonicalUrl: url,
        ogImage: coin.logo,
        lang: language,
        keywords: [coin.name, coin.symbol, `سعر ${coin.name}`, `${coin.symbol} USD`],
        schemas: [
          { '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: isAr ? 'العملات المشفرة' : 'Cryptocurrencies', item: `${base}${buildLocalizedPath('/cryptocurrencies', language)}` },
            { '@type': 'ListItem', position: 2, name: coin.name, item: url } ] },
          { '@type': 'FinancialProduct', name: `${coin.name} (${coin.symbol})`, url, description: data?.description ? String(data.description).slice(0, 300) : undefined,
            offers: { '@type': 'Offer', price: coin.price, priceCurrency: 'USD' } },
          { '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
        ],
      });
      setRobots('index,follow');
    }
  }, [state, coin, data, language, isAr]);

  useEffect(() => {
    if (state !== 'ok') return;
    fetch(`/api/markets/cryptocurrencies?limit=12&sort=market_cap${data?.category ? `&category=${encodeURIComponent(data.category)}` : ''}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const list: any[] = Array.isArray(d) ? d : d.items || d.coins || d.data || [];
        setSimilar(list.map(normalizeCoin).filter((c) => c.slug !== slug).slice(0, 4));
      })
      .catch(() => {});
  }, [state, slug, data]);

  const allPts = useMemo(() => normPoints(data?.history ?? data?.ohlcv ?? data?.chart ?? data?.prices ?? data?.sparkline), [data]);
  const pts = useMemo(() => {
    const r = RANGES.find((x) => x.id === range)!;
    if (!allPts.length || r.ms === Infinity) return allPts;
    const end = allPts[allPts.length - 1].t;
    const f = allPts.filter((p) => p.t >= end - r.ms);
    return f.length >= 2 ? f : allPts.slice(-Math.min(allPts.length, 30));
  }, [allPts, range]);

  const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="space-y-6 pb-16 w-full max-w-full overflow-x-hidden" dir={isAr ? 'rtl' : 'ltr'}>{children}</div>
  );

  if (state === 'loading') return <Shell><div className="h-64 rounded-2xl bg-[#0B0B0F] border border-white/10 animate-pulse" /></Shell>;

  if (state === 'notfound' || state === 'error') {
    return (
      <Shell>
        <div className="max-w-xl mx-auto text-center bg-[#0B0B0F] border border-white/10 rounded-3xl p-8 mt-8 space-y-4">
          <AlertTriangle className="w-10 h-10 text-[#D4D7DE] mx-auto" />
          <h1 className="text-xl font-black text-white">{state === 'notfound' ? '404 - العملة غير موجودة' : 'تعذر تحميل بيانات العملة'}</h1>
          <p className="text-sm text-[#8A8F99]">{state === 'notfound' ? 'العملة المطلوبة غير مدعومة أو الرابط غير صحيح.' : 'حدث خطأ أثناء الاتصال بالخادم. حاول مرة أخرى.'}</p>
          <a href={buildLocalizedPath('/cryptocurrencies', language)} onClick={(e) => { e.preventDefault(); go('/cryptocurrencies'); }} className="inline-block px-5 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-sm font-bold">
            العودة إلى العملات المشفرة
          </a>
        </div>
      </Shell>
    );
  }

  const c = coin!;
  const d = data;
  const supply = (v: any) => (num(v) ? num(v).toLocaleString('en-US', { maximumFractionDigits: 0 }) : '—');
  const metrics: [string, React.ReactNode][] = [
    ['الترتيب', `#${c.rank}`],
    ['القيمة السوقية', fmtBig(c.marketCap)],
    ['حجم التداول 24س', fmtBig(c.volume24h)],
    ['تغير 24س', <Delta key="a" v={c.change24h} />],
    ['تغير 7ي', <Delta key="b" v={num(d.change7d ?? d.priceChangePercentage7d ?? d.price_change_percentage_7d)} />],
    ['المعروض المتداول', supply(d.circulatingSupply ?? d.circulating_supply)],
    ['إجمالي المعروض', supply(d.totalSupply ?? d.total_supply)],
    ['الحد الأقصى للمعروض', supply(d.maxSupply ?? d.max_supply)],
    ['أعلى سعر (ATH)', num(d.ath) ? fmtPrice(num(d.ath)) : '—'],
    ['أدنى سعر (ATL)', num(d.atl) ? fmtPrice(num(d.atl)) : '—'],
  ];
  const faq = FAQ(c.name, c.symbol);
  const table = allPts.slice(-10).reverse();
  const news: any[] = Array.isArray(d.news) ? d.news : [];
  const formattedUpdatedAt = feedMeta.updatedAt
    ? new Date(feedMeta.updatedAt).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', { dateStyle: 'short', timeStyle: 'short' })
    : '—';

  return (
    <Shell>
      <nav className="text-xs text-[#8A8F99] pt-2 flex flex-wrap gap-2">
        <button onClick={() => go('/')} className="hover:text-white cursor-pointer">{isAr ? 'الرئيسية' : 'Home'}</button><span>/</span>
        <button onClick={() => go('/cryptocurrencies')} className="hover:text-white cursor-pointer">{isAr ? 'العملات المشفرة' : 'Cryptocurrencies'}</button><span>/</span>
        <span className="font-bold text-white">{c.name}</span>
      </nav>

      <header className="rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {c.logo && <img src={c.logo} alt={c.name} className="w-10 h-10 rounded-full" />}
            <h1 className="text-xl sm:text-3xl font-black text-white min-w-0 break-words">سعر {c.name} <span className="text-[#8A8F99] font-mono text-base">{c.symbol}</span></h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${
                feedMeta.stale
                  ? 'bg-[#111115] border-white/15 text-[#B0B5BF]'
                  : 'bg-[#111115] border-[#C9A24B]/40 text-[#D4D7DE]'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${feedMeta.stale ? 'bg-[#8A8F99]' : 'bg-[#C9A24B] animate-pulse'}`} />
              <span>{feedMeta.stale ? (isAr ? 'بيانات قديمة (Stale)' : 'Stale') : (isAr ? 'تحديث مباشر (Live)' : 'Live')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-white/10 text-[11px] font-mono text-[#D4D7DE]">
              <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{formattedUpdatedAt}</span>
              {feedMeta.source && <span className="text-[#8A8F99]">· {feedMeta.source}</span>}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-3 mt-4" dir="ltr">
          <span className="text-3xl sm:text-4xl font-black font-mono text-white">{fmtPrice(c.price)}</span>
          <Delta v={c.change24h} />
        </div>
      </header>

      <section className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-3 sm:p-5">
        <div className="flex gap-1.5 mb-3 overflow-x-auto" role="tablist">
          {RANGES.map((r) => (
            <button key={r.id} role="tab" aria-selected={range === r.id} onClick={() => setRange(r.id)}
              className={`shrink-0 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${range === r.id ? 'bg-[#C9A24B] text-[#050506]' : 'bg-[#111115] text-[#B0B5BF] hover:text-white border border-white/10'}`}>{r.label}</button>
          ))}
        </div>
        <Chart pts={pts} />
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {metrics.map(([l, v]) => (
          <div key={l} className="bg-[#0B0B0F] border border-white/10 rounded-xl p-3 min-w-0">
            <div className="text-[10px] text-[#8A8F99]">{l}</div>
            <div className="text-sm font-black font-mono text-white truncate mt-1" dir="ltr">{v}</div>
          </div>
        ))}
      </section>

      <InContentNativeAd
        slotKey={`page:crypto:${slug}:slot-1`}
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {(d.description || d.desc) && (
        <section className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-5">
          <h2 className="text-base font-black text-white mb-2">نبذة عن {c.name}</h2>
          <p className="text-sm text-[#B0B5BF] leading-relaxed">{String(d.description || d.desc)}</p>
        </section>
      )}

      {table.length > 0 && (
        <section className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4">
          <h2 className="text-base font-black text-white mb-3">ملخص البيانات التاريخية (OHLCV)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono" dir="ltr">
              <thead className="text-[#8A8F99]"><tr>{['Date', 'Open', 'High', 'Low', 'Close', 'Volume'].map((h) => <th key={h} className="p-2 text-left">{h}</th>)}</tr></thead>
              <tbody className="text-[#D4D7DE]">
                {table.map((p) => (
                  <tr key={p.t} className="border-t border-white/10">
                    <td className="p-2 whitespace-nowrap">{new Date(p.t).toISOString().slice(0, 10)}</td>
                    <td className="p-2">{fmtPrice(p.o)}</td><td className="p-2">{fmtPrice(p.h)}</td>
                    <td className="p-2">{fmtPrice(p.l)}</td><td className="p-2">{fmtPrice(p.c)}</td><td className="p-2">{fmtBig(p.v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {news.length > 0 && (
        <section className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-5">
          <h2 className="text-base font-black text-white mb-3">أخبار وسياق السوق</h2>
          <ul className="space-y-2">
            {news.slice(0, 5).map((n, i) => (
              <li key={i} className="text-sm text-[#B0B5BF]">{n.url ? <a href={n.url} target="_blank" rel="noopener noreferrer" className="hover:text-white">{n.title}</a> : n.title}</li>
            ))}
          </ul>
        </section>
      )}

      {similar.length > 0 && (
        <section>
          <h2 className="text-base font-black text-white mb-3">عملات مشابهة</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {similar.map((s) => (
              <a key={s.slug} href={buildLocalizedPath(`/cryptocurrencies/${s.slug}`, language)} onClick={(e) => { e.preventDefault(); go(`/cryptocurrencies/${s.slug}`); }}
                className="bg-[#0B0B0F] border border-white/10 hover:border-[#C9A24B]/50 rounded-xl p-3 min-w-0 block">
                <div className="flex items-center gap-2 min-w-0">
                  {s.logo && <img src={s.logo} alt="" className="w-5 h-5 rounded-full shrink-0" loading="lazy" />}
                  <span className="text-xs font-bold text-white truncate">{s.name}</span>
                </div>
                <div className="flex items-center justify-between mt-2 gap-1" dir="ltr">
                  <span className="text-xs font-mono text-[#D4D7DE] truncate">{fmtPrice(s.price)}</span><Delta v={s.change24h} />
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      <InContentNativeAd
        slotKey={`page:crypto:${slug}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      <section className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-black text-white">الأسئلة الشائعة</h2>
        {faq.map((f) => (
          <details key={f.q} className="border-t border-white/10 pt-3">
            <summary className="text-sm font-bold text-white cursor-pointer">{f.q}</summary>
            <p className="text-sm text-[#8A8F99] mt-2 leading-relaxed">{f.a}</p>
          </details>
        ))}
      </section>

      <button onClick={() => go('/cryptocurrencies')} className="flex items-center gap-1 text-xs font-bold text-[#D4D7DE] hover:text-white cursor-pointer">
        <ChevronLeft className="w-4 h-4" />جميع العملات المشفرة
      </button>
    </Shell>
  );
};

export default CryptoCoinDetailPage;
