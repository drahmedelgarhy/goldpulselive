import { getSaghaDb } from './db';
import { countApprovedSaghaItemsForScope, getActiveShopSubscription } from './saghaService';

interface Make200Fn<T> {
  (opts: {
    title: string;
    description: string;
    canonicalOverride?: string;
    robots?: string;
    ogType?: 'website' | 'article';
    ogImage?: string;
    publishedTime?: string;
    modifiedTime?: string;
    hreflangsOverride?: Array<{ lang: string; href: string }>;
    schemas?: Record<string, any>[];
    h1Summary?: string;
  }): T;
}

function buildCrumbSchema(baseUrl: string, crumbs: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: c.name,
      item: c.path.startsWith('http') ? c.path : `${baseUrl}${c.path}`,
    })),
  };
}

const PRIVATE_WORKSPACE_SEGMENTS = new Set([
  'sell',
  'my-account',
  'edit-listing',
  'workspace',
  'post',
  'add-listing',
  'new-listing',
  'create-listing',
  'my-listings',
  'favorites',
  'create-shop',
  'register-shop',
  'my-shop',
  'merchant',
  'manage',
  'subscribe',
]);

export function resolveSaghaRouteSeo<T>(params: {
  cleanPath: string;
  lang: string;
  baseUrl: string;
  arHref: string;
  standardHreflangs: Array<{ lang: string; href: string }>;
  make200: Make200Fn<T>;
  make404: () => T;
}): T {
  const { cleanPath, lang, baseUrl, make200, make404 } = params;
  const isAr = lang === 'ar';
  const isEn = !isAr;
  const langPrefix = isAr ? '' : `/${lang}`;
  const homePath = isAr ? '/' : `/${lang}`;
  const saghaRootPath = `${langPrefix}/al-sagha`;

  if (cleanPath === '/al-sagha') {
    const title = isEn
      ? 'Al-Sagha Egypt Gold Marketplace — Used Gold, Verified Shops & Merchant Stores | نبض الذهب مباشر'
      : 'الصاغة المصرية — سوق الذهب المستعمل ودليل محلات ومتاجر الذهب في مصر | نبض الذهب مباشر';
    const description = isEn
      ? 'Browse verified goldsmith shops across all 27 Egyptian governorates, compare live 24K/21K/18K store jewelry and bullion prices, and buy or sell inspected used gold safely.'
      : 'منصة الصاغة المصرية المتخصصة: سوق الذهب المستعمل الخاضع للمراجعة، دليل محلات الذهب في جميع محافظات مصر الـ 27، ومتاجر المشغولات والسبائك المرتبطة بسعر الذهب اللحظي.';
    return make200({
      title,
      description,
      schemas: [
        buildCrumbSchema(baseUrl, [
          { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
          { name: isEn ? 'Al-Sagha Marketplace' : 'الصاغة المصرية', path: saghaRootPath },
        ]),
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: title,
          description,
          url: `${baseUrl}${saghaRootPath}`,
          inLanguage: lang,
        },
      ],
    });
  }

  const subPath = cleanPath.slice('/al-sagha/'.length).replace(/\/+$/, '');
  const segments = subPath
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });

  if (segments.length === 0) {
    return make404();
  }

  const first = segments[0].toLowerCase();

  // Private authenticated user/merchant routes -> 200 with noindex, nofollow
  if (PRIVATE_WORKSPACE_SEGMENTS.has(first)) {
    return make200({
      title: isEn
        ? 'Al-Sagha Merchant & Account Workspace | نبض الذهب مباشر'
        : 'إدارة حسابك ومتجرك في الصاغة | نبض الذهب مباشر',
      description: isEn
        ? 'Manage your used gold listings, shop profile, KYC verification, and merchant store on GoldPulse Live Al-Sagha.'
        : 'لوحة إدارة إعلانات الذهب المستعمل وصفحة المحل والتوثيق والمتجر التجاري في الصاغة.',
      robots: 'noindex, nofollow',
      hreflangsOverride: [],
    });
  }

  // Static section hubs (1 segment)
  if (segments.length === 1) {
    if (first === 'used-gold' || first === 'used' || first === 'listings') {
      const canPath = `${langPrefix}/al-sagha/used-gold`;
      return make200({
        title: isEn
          ? 'Used Gold for Sale in Egypt (21K, 18K, 24K Rings, Bangles & Chains) | نبض الذهب مباشر Al-Sagha'
          : 'ذهب مستعمل للبيع في مصر (عيار 21 و18 و24 — خواتم وغوايش وسلاسل) | الصاغة GoldPulse Live',
        description: isEn
          ? 'Moderated used gold listings across Cairo, Giza, Alexandria, and all Egyptian governorates with live raw gold price comparison.'
          : 'تصفح إعلانات الذهب المستعمل المعتمدة في القاهرة والجيزة والإسكندرية وكافة محافظات مصر مع مقارنة فورية بقيمة الذهب الخام اللحظية.',
        canonicalOverride: `${baseUrl}${canPath}`,
        hreflangsOverride: [
          { lang: 'ar', href: `${baseUrl}/al-sagha/used-gold` },
          { lang: 'en', href: `${baseUrl}/en/al-sagha/used-gold` },
          { lang: 'x-default', href: `${baseUrl}/al-sagha/used-gold` },
        ],
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: isEn ? 'Used Gold' : 'الذهب المستعمل', path: canPath },
          ]),
        ],
      });
    }

    if (first === 'shops') {
      const canPath = `${langPrefix}/al-sagha/shops`;
      return make200({
        title: isEn
          ? 'Egypt Gold & Jewelry Shops Directory (27 Governorates) | نبض الذهب مباشر Al-Sagha'
          : 'دليل محلات الصاغة والذهب في مصر (جميع المحافظات والمدن) | نبض الذهب مباشر',
        description: isEn
          ? 'Find trusted gold and jewelry shops across Egypt with verified badges, addresses, working hours, and direct contact.'
          : 'دليل شامل لمحلات الصاغة والمجوهرات في مصر حسب المحافظة والمدينة والمنطقة مع شارات التوثيق والعناوين وأرقام التواصل.',
        canonicalOverride: `${baseUrl}${canPath}`,
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: isEn ? 'Gold Shops Directory' : 'دليل محلات الذهب', path: canPath },
          ]),
        ],
      });
    }

    if (first === 'stores') {
      const canPath = `${langPrefix}/al-sagha/stores`;
      return make200({
        title: isEn
          ? 'Official Gold Merchant Stores in Egypt — Live Catalogs & Bullion | نبض الذهب مباشر'
          : 'متاجر الصاغة التجارية المعتمدة في مصر — مشغولات وسبائك بالأسعار الحية | نبض الذهب مباشر',
        description: isEn
          ? 'Explore active gold merchant storefronts in Egypt showcasing new 21K/18K jewelry and 24K bullion with transparent making fees.'
          : 'تصفح المتاجر التجارية النشطة لمحلات الذهب في مصر وتعرف على أحدث المشغولات والسبائك مع تفصيل السعر الخام والمصنعية.',
        canonicalOverride: `${baseUrl}${canPath}`,
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: isEn ? 'Merchant Stores' : 'المتاجر التجارية', path: canPath },
          ]),
        ],
      });
    }

    if (first === 'products') {
      const canPath = `${langPrefix}/al-sagha/products`;
      return make200({
        title: isEn
          ? 'New Gold Jewelry & Store Products in Egypt (21K, 18K, 24K) | نبض الذهب مباشر Al-Sagha'
          : 'مشغولات ومنتجات متاجر الذهب في مصر (عيار 21 و18 و24) | الصاغة GoldPulse Live',
        description: isEn
          ? 'Compare gold rings, bangles, chains, sets, and wedding bands from subscribed Egyptian jewelry stores.'
          : 'قارن أحدث الخواتم والغوايش والسلاسل والأطقم والدبل الذهبية المعروضة من متاجر الصاغة المشتركة في مصر.',
        canonicalOverride: `${baseUrl}${canPath}`,
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: isEn ? 'Store Products' : 'منتجات المتاجر', path: canPath },
          ]),
        ],
      });
    }

    if (first === 'bullion') {
      const canPath = `${langPrefix}/al-sagha/bullion`;
      return make200({
        title: isEn
          ? 'Gold Bullion Bars & Gold Coins from Egypt Stores | نبض الذهب مباشر Al-Sagha'
          : 'سبائك وجنيهات الذهب من متاجر الصاغة في مصر | نبض الذهب مباشر',
        description: isEn
          ? 'Browse 24K gold bars and 21K gold coins offered by active Egyptian bullion and jewelry stores.'
          : 'عروض سبائك الذهب عيار 24 والجنيهات الذهبية عيار 21 من متاجر الذهب النشطة في الصاغة المصرية.',
        canonicalOverride: `${baseUrl}${canPath}`,
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: isEn ? 'Bullion & Coins' : 'السبائك والجنيهات', path: canPath },
          ]),
        ],
      });
    }

    if (first === 'search') {
      const canPath = `${langPrefix}/al-sagha/search`;
      return make200({
        title: isEn ? 'Search Al-Sagha Gold Marketplace | نبض الذهب مباشر' : 'البحث المتقدم في الصاغة المصرية | نبض الذهب مباشر',
        description: isEn
          ? 'Filter gold listings, shops, stores, and bullion by karat, weight, price, and Egyptian governorate.'
          : 'ابحث في الصاغة حسب العيار والوزن والسعر والمحافظة والمدينة والمنطقة.',
        canonicalOverride: `${baseUrl}${canPath}`,
        robots: 'noindex, follow',
      });
    }

    return make404();
  }

  let db: ReturnType<typeof getSaghaDb>;
  try {
    db = getSaghaDb();
  } catch {
    return make404();
  }
  const nowIso = new Date().toISOString();

  // Dynamic 3-segment route: /al-sagha/location/:govSlug/:citySlug (and alias /al-sagha/governorate/:govSlug/:citySlug)
  if (segments.length === 3 && (first === 'location' || first === 'governorate')) {
    const govSlug = segments[1].trim().toLowerCase();
    const citySlug = segments[2].trim().toLowerCase();
    if (!govSlug || !citySlug) return make404();

    const gov = db
      .prepare(
        "SELECT * FROM sagha_locations WHERE LOWER(slug) = ? AND level = 'governorate' AND is_active = 1 LIMIT 1"
      )
      .get(govSlug) as any;
    if (!gov) return make404();

    const city = db
      .prepare(
        "SELECT * FROM sagha_locations WHERE LOWER(slug) = ? AND parent_id = ? AND level = 'city' AND is_active = 1 LIMIT 1"
      )
      .get(citySlug, gov.id) as any;
    if (!city) return make404();

    const counts = countApprovedSaghaItemsForScope(
      db,
      { governorateId: Number(gov.id), cityId: Number(city.id) },
      nowIso
    );
    if (counts.totalCount === 0) {
      return make404();
    }

    const canPath = `${langPrefix}/al-sagha/location/${gov.slug}/${city.slug}`;
    const govLabel = isEn ? gov.name_en : gov.name_ar;
    const cityLabel = isEn ? city.name_en : city.name_ar;
    const title = isEn
      ? `Gold Shops & Used Gold in ${city.name_en}, ${gov.name_en} | نبض الذهب مباشر Al-Sagha`
      : `محلات الذهب والذهب المستعمل في ${city.name_ar} — ${gov.name_ar} | الصاغة GoldPulse Live`;
    const description = isEn
      ? `Browse ${counts.totalCount} active gold shops, jewelry stores, and inspected used gold listings in ${city.name_en}, ${gov.name_en} on GoldPulse Live Al-Sagha.`
      : `تصفح ${counts.totalCount} من محلات الصاغة والمتاجر المعتمدة وإعلانات الذهب المستعمل في ${city.name_ar} بمحافظة ${gov.name_ar}.`;

    return make200({
      title,
      description,
      canonicalOverride: `${baseUrl}${canPath}`,
      hreflangsOverride: [
        { lang: 'ar', href: `${baseUrl}/al-sagha/location/${gov.slug}/${city.slug}` },
        { lang: 'en', href: `${baseUrl}/en/al-sagha/location/${gov.slug}/${city.slug}` },
        { lang: 'x-default', href: `${baseUrl}/al-sagha/location/${gov.slug}/${city.slug}` },
      ],
      schemas: [
        buildCrumbSchema(baseUrl, [
          { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
          { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
          { name: govLabel, path: `${langPrefix}/al-sagha/location/${gov.slug}` },
          { name: cityLabel, path: canPath },
        ]),
      ],
      h1Summary: `${cityLabel} — ${govLabel}`,
    });
  }

  // Dynamic 2-segment routes: /al-sagha/<type>/<slug>
  if (segments.length === 2) {
    const slug = segments[1].trim();
    if (!slug) return make404();

    // 1. Used Gold Listing Detail
    if (first === 'used-gold' || first === 'used' || first === 'listings' || first === 'listing') {
      const row = db
        .prepare(`
          SELECT
            l.*,
            c.name_ar AS cat_ar, c.name_en AS cat_en,
            g.name_ar AS gov_ar, g.name_en AS gov_en,
            ci.name_ar AS city_ar, ci.name_en AS city_en
          FROM sagha_used_listings l
          JOIN sagha_categories c ON c.id = l.category_id
          JOIN sagha_locations g ON g.id = l.governorate_id
          JOIN sagha_locations ci ON ci.id = l.city_id
          WHERE (l.slug = ? OR l.id = ?)
            AND l.deleted_at IS NULL
            AND l.status = 'published'
            AND l.moderation_status = 'approved'
            AND (l.expires_at IS NULL OR l.expires_at > ?)
          LIMIT 1
        `)
        .get(slug, slug, nowIso) as any;

      if (!row) {
        return make404();
      }

      const imgRow = db
        .prepare('SELECT image_url FROM sagha_listing_images WHERE listing_id = ? ORDER BY is_primary DESC, sort_order ASC LIMIT 1')
        .get(row.id) as { image_url?: string } | undefined;

      const absImg = imgRow?.image_url
        ? imgRow.image_url.startsWith('http')
          ? imgRow.image_url
          : `${baseUrl}${imgRow.image_url}`
        : `${baseUrl}/og-goldpulselive.png`;

      const canPath = `${langPrefix}/al-sagha/used-gold/${row.slug}`;
      const canUrl = `${baseUrl}${canPath}`;
      const title = isEn
        ? `${row.title} — ${row.karat}K (${row.weight_grams}g) in ${row.gov_en} | نبض الذهب مباشر Al-Sagha`
        : `${row.title} — عيار ${row.karat} (${row.weight_grams} جرام) في ${row.gov_ar} | الصاغة GoldPulse Live`;
      const descSnippet = String(row.description || '').replace(/\s+/g, ' ').trim().slice(0, 155);
      const description = isEn
        ? `Used ${row.karat}K gold ${row.cat_en} (${row.weight_grams}g) in ${row.city_en}, ${row.gov_en} — Asking ${row.asking_price_egp} EGP. ${descSnippet}`
        : `${row.cat_ar} ذهب مستعمل عيار ${row.karat} وزن ${row.weight_grams} جرام في ${row.city_ar}، ${row.gov_ar} بسعر مطلوب ${row.asking_price_egp} ج.م — ${descSnippet}`;

      return make200({
        title,
        description,
        canonicalOverride: canUrl,
        ogImage: absImg,
        publishedTime: row.published_at || row.created_at,
        modifiedTime: row.updated_at,
        hreflangsOverride: [
          { lang: 'ar', href: `${baseUrl}/al-sagha/used-gold/${row.slug}` },
          { lang: 'en', href: `${baseUrl}/en/al-sagha/used-gold/${row.slug}` },
          { lang: 'x-default', href: `${baseUrl}/al-sagha/used-gold/${row.slug}` },
        ],
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: isEn ? 'Used Gold' : 'الذهب المستعمل', path: `${langPrefix}/al-sagha/used-gold` },
            { name: row.title, path: canPath },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: row.title,
            description,
            image: [absImg],
            category: isEn ? row.cat_en : row.cat_ar,
            itemCondition: 'https://schema.org/UsedCondition',
            offers: {
              '@type': 'Offer',
              url: canUrl,
              priceCurrency: 'EGP',
              price: String(row.asking_price_egp),
              availability: 'https://schema.org/InStock',
              itemCondition: 'https://schema.org/UsedCondition',
            },
          },
        ],
        h1Summary: row.title,
      });
    }

    // 2. Shop Directory Detail
    if (first === 'shops' || first === 'shop') {
      const shop = db
        .prepare(`
          SELECT
            sh.*,
            g.name_ar AS gov_ar, g.name_en AS gov_en,
            ci.name_ar AS city_ar, ci.name_en AS city_en,
            d.name_ar AS dist_ar, d.name_en AS dist_en
          FROM sagha_shops sh
          JOIN sagha_locations g ON g.id = sh.governorate_id
          JOIN sagha_locations ci ON ci.id = sh.city_id
          JOIN sagha_locations d ON d.id = sh.district_id
          WHERE (sh.slug = ? OR sh.store_slug = ? OR sh.id = ?)
            AND sh.deleted_at IS NULL
            AND sh.shop_status = 'active'
          LIMIT 1
        `)
        .get(slug, slug, slug) as any;

      if (!shop) {
        return make404();
      }

      const displayName = isEn && shop.name_en ? shop.name_en : shop.name_ar;
      const canPath = `${langPrefix}/al-sagha/shops/${shop.slug}`;
      const canUrl = `${baseUrl}${canPath}`;
      const absLogo = shop.logo_url
        ? shop.logo_url.startsWith('http')
          ? shop.logo_url
          : `${baseUrl}${shop.logo_url}`
        : `${baseUrl}/og-goldpulselive.png`;

      const title = isEn
        ? `${displayName} — Gold & Jewelry Shop in ${shop.city_en}, ${shop.gov_en} | نبض الذهب مباشر Al-Sagha`
        : `${shop.name_ar} — محل ذهب ومجوهرات في ${shop.city_ar}، ${shop.gov_ar} | دليل الصاغة GoldPulse Live`;
      const description = isEn
        ? String(
            shop.description_en ||
              shop.description_ar ||
              `Address, phone, and verification status for ${displayName} in ${shop.dist_en}, ${shop.city_en}, ${shop.gov_en}.`
          ).slice(0, 165)
        : String(
            shop.description_ar ||
              `عنوان ورقم تواصل وحالة توثيق محل ${shop.name_ar} للذهب والمجوهرات في ${shop.dist_ar}، ${shop.city_ar}، محافظة ${shop.gov_ar}.`
          ).slice(0, 165);

      return make200({
        title,
        description,
        canonicalOverride: canUrl,
        ogImage: absLogo,
        modifiedTime: shop.updated_at,
        hreflangsOverride: [
          { lang: 'ar', href: `${baseUrl}/al-sagha/shops/${shop.slug}` },
          { lang: 'en', href: `${baseUrl}/en/al-sagha/shops/${shop.slug}` },
          { lang: 'x-default', href: `${baseUrl}/al-sagha/shops/${shop.slug}` },
        ],
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: isEn ? 'Gold Shops' : 'محلات الذهب', path: `${langPrefix}/al-sagha/shops` },
            { name: displayName, path: canPath },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'JewelryStore',
            name: displayName,
            description,
            url: canUrl,
            image: [absLogo],
            telephone: shop.phone,
            address: {
              '@type': 'PostalAddress',
              streetAddress: shop.address_detail || shop.dist_ar,
              addressLocality: isEn ? shop.city_en : shop.city_ar,
              addressRegion: isEn ? shop.gov_en : shop.gov_ar,
              addressCountry: 'EG',
            },
          },
        ],
        h1Summary: displayName,
      });
    }

    // 3. Paid Merchant Storefront Detail (404 if store_admin_suspended = 1 or no active store subscription!)
    if (first === 'stores' || first === 'store') {
      const shop = db
        .prepare(`
          SELECT
            sh.*,
            g.name_ar AS gov_ar, g.name_en AS gov_en,
            ci.name_ar AS city_ar, ci.name_en AS city_en,
            d.name_ar AS dist_ar, d.name_en AS dist_en
          FROM sagha_shops sh
          JOIN sagha_locations g ON g.id = sh.governorate_id
          JOIN sagha_locations ci ON ci.id = sh.city_id
          JOIN sagha_locations d ON d.id = sh.district_id
          WHERE (sh.store_slug = ? OR sh.slug = ? OR sh.id = ?)
            AND sh.deleted_at IS NULL
            AND sh.shop_status = 'active'
            AND COALESCE(sh.store_admin_suspended, 0) = 0
          LIMIT 1
        `)
        .get(slug, slug, slug) as any;

      if (!shop) {
        return make404();
      }

      const activeSub = getActiveShopSubscription(db, shop.id, nowIso);
      if (!activeSub) {
        return make404();
      }

      const effectiveStoreSlug = shop.store_slug || shop.slug;
      const storeAr = shop.store_name_ar || shop.name_ar;
      const storeEn = shop.store_name_en || shop.name_en || storeAr;
      const displayName = isEn ? storeEn : storeAr;
      const canPath = `${langPrefix}/al-sagha/stores/${effectiveStoreSlug}`;
      const canUrl = `${baseUrl}${canPath}`;
      const bannerOrLogo = shop.store_banner_url || shop.logo_url || shop.cover_url;
      const absLogo = bannerOrLogo
        ? bannerOrLogo.startsWith('http')
          ? bannerOrLogo
          : `${baseUrl}${bannerOrLogo}`
        : `${baseUrl}/og-goldpulselive.png`;

      const title = isEn
        ? `${displayName} Official Gold Store — Jewelry & Bullion Catalog | نبض الذهب مباشر Al-Sagha`
        : `متجر ${storeAr} للذهب والمجوهرات — كتالوج المشغولات والسبائك | الصاغة GoldPulse Live`;
      const description = isEn
        ? String(
            shop.store_description_en ||
              `Browse live gold jewelry and bullion products from ${displayName} in ${shop.city_en}, ${shop.gov_en} on GoldPulse Live Al-Sagha.`
          ).slice(0, 165)
        : String(
            shop.store_description_ar ||
              `تصفح كتالوج المشغولات والسبائك الذهبية في متجر ${storeAr} (${shop.city_ar}، ${shop.gov_ar}) مع تفصيل السعر الخام والمصنعية.`
          ).slice(0, 165);

      return make200({
        title,
        description,
        canonicalOverride: canUrl,
        ogImage: absLogo,
        modifiedTime: shop.updated_at,
        hreflangsOverride: [
          { lang: 'ar', href: `${baseUrl}/al-sagha/stores/${effectiveStoreSlug}` },
          { lang: 'en', href: `${baseUrl}/en/al-sagha/stores/${effectiveStoreSlug}` },
          { lang: 'x-default', href: `${baseUrl}/al-sagha/stores/${effectiveStoreSlug}` },
        ],
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: isEn ? 'Merchant Stores' : 'المتاجر التجارية', path: `${langPrefix}/al-sagha/stores` },
            { name: displayName, path: canPath },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'JewelryStore',
            name: displayName,
            description,
            url: canUrl,
            image: [absLogo],
            telephone: shop.phone,
            address: {
              '@type': 'PostalAddress',
              streetAddress: shop.address_detail || shop.dist_ar,
              addressLocality: isEn ? shop.city_en : shop.city_ar,
              addressRegion: isEn ? shop.gov_en : shop.gov_ar,
              addressCountry: 'EG',
            },
          },
        ],
        h1Summary: displayName,
      });
    }

    // 4. Store Product Detail (404 if unapproved, hidden, suspended store, or parent store subscription inactive!)
    if (first === 'products' || first === 'product') {
      const prod = db
        .prepare(`
          SELECT
            p.*,
            sh.id AS parent_shop_id,
            sh.slug AS shop_slug,
            sh.store_slug AS shop_store_slug,
            sh.name_ar AS shop_name_ar,
            sh.name_en AS shop_name_en,
            sh.store_name_ar AS shop_store_name_ar,
            sh.store_name_en AS shop_store_name_en,
            sh.shop_status,
            sh.store_admin_suspended,
            sh.deleted_at AS shop_deleted_at,
            c.name_ar AS cat_ar,
            c.name_en AS cat_en
          FROM sagha_shop_products p
          JOIN sagha_shops sh ON sh.id = p.shop_id
          JOIN sagha_categories c ON c.id = p.category_id
          WHERE (p.slug = ? OR p.id = ?)
            AND p.deleted_at IS NULL
            AND p.moderation_status = 'approved'
            AND p.stock_status != 'hidden'
            AND sh.deleted_at IS NULL
            AND sh.shop_status = 'active'
            AND COALESCE(sh.store_admin_suspended, 0) = 0
          LIMIT 1
        `)
        .get(slug, slug) as any;

      if (!prod) {
        return make404();
      }

      const activeSub = getActiveShopSubscription(db, prod.parent_shop_id, nowIso);
      if (!activeSub) {
        return make404();
      }

      const imgRow = db
        .prepare('SELECT image_url FROM sagha_product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC LIMIT 1')
        .get(prod.id) as { image_url?: string } | undefined;
      const absImg = imgRow?.image_url
        ? imgRow.image_url.startsWith('http')
          ? imgRow.image_url
          : `${baseUrl}${imgRow.image_url}`
        : `${baseUrl}/og-goldpulselive.png`;

      const prodName = isEn && prod.name_en ? prod.name_en : prod.name_ar;
      const storeAr = prod.shop_store_name_ar || prod.shop_name_ar;
      const storeEn = prod.shop_store_name_en || prod.shop_name_en || storeAr;
      const shopName = isEn ? storeEn : storeAr;
      const effectiveStoreSlug = prod.shop_store_slug || prod.shop_slug;
      const canPath = `${langPrefix}/al-sagha/products/${prod.slug}`;
      const canUrl = `${baseUrl}${canPath}`;

      const title = isEn
        ? `${prodName} — ${prod.karat}K (${prod.weight_grams}g) by ${shopName} | نبض الذهب مباشر Al-Sagha`
        : `${prod.name_ar} — عيار ${prod.karat} (${prod.weight_grams} جرام) من ${storeAr} | الصاغة GoldPulse Live`;
      const description = isEn
        ? `${prodName} (${prod.karat}K, ${prod.weight_grams}g) offered by ${shopName} — Indicative price ${prod.final_price_egp} EGP.`
        : `${prod.name_ar} ذهب عيار ${prod.karat} وزن ${prod.weight_grams} جرام من متجر ${storeAr} — السعر الاسترشادي ${prod.final_price_egp} ج.م.`;

      const availability =
        prod.stock_status === 'out_of_stock' || prod.stock_status === 'sold'
          ? 'https://schema.org/OutOfStock'
          : prod.stock_status === 'made_to_order'
          ? 'https://schema.org/PreOrder'
          : 'https://schema.org/InStock';

      return make200({
        title,
        description,
        canonicalOverride: canUrl,
        ogImage: absImg,
        modifiedTime: prod.updated_at,
        hreflangsOverride: [
          { lang: 'ar', href: `${baseUrl}/al-sagha/products/${prod.slug}` },
          { lang: 'en', href: `${baseUrl}/en/al-sagha/products/${prod.slug}` },
          { lang: 'x-default', href: `${baseUrl}/al-sagha/products/${prod.slug}` },
        ],
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: shopName, path: `${langPrefix}/al-sagha/stores/${effectiveStoreSlug}` },
            { name: prodName, path: canPath },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: prodName,
            description,
            image: [absImg],
            brand: prod.brand_or_mint
              ? { '@type': 'Brand', name: prod.brand_or_mint }
              : { '@type': 'Organization', name: shopName },
            category: isEn ? prod.cat_en : prod.cat_ar,
            itemCondition: 'https://schema.org/NewCondition',
            offers: {
              '@type': 'Offer',
              url: canUrl,
              priceCurrency: 'EGP',
              price: String(prod.final_price_egp),
              availability,
              seller: { '@type': 'JewelryStore', name: shopName },
            },
          },
        ],
        h1Summary: prodName,
      });
    }

    // 5. Category Landings (Anti-Thin-Content Gate: 404 when approved item count === 0)
    if (first === 'category') {
      const cat = db
        .prepare('SELECT * FROM sagha_categories WHERE LOWER(slug) = ? AND is_active = 1 LIMIT 1')
        .get(slug.toLowerCase()) as any;
      if (!cat) return make404();

      const counts = countApprovedSaghaItemsForScope(db, { categoryId: cat.id }, nowIso);
      if (counts.totalCount === 0) {
        return make404();
      }

      const canPath = `${langPrefix}/al-sagha/category/${cat.slug}`;
      const label = isEn ? cat.name_en : cat.name_ar;
      return make200({
        title: isEn
          ? `${cat.name_en} in Egypt — Used & New Gold Prices | نبض الذهب مباشر Al-Sagha`
          : `${cat.name_ar} ذهب في مصر — أسعار وعروض المتاجر والمستعمل | الصاغة GoldPulse Live`,
        description: isEn
          ? `Browse ${counts.totalCount} new and inspected used gold ${cat.name_en.toLowerCase()} across Egypt on GoldPulse Live Al-Sagha.`
          : `تصفح ${counts.totalCount} من عروض ${cat.name_ar} الذهبية الجديدة والمستعملة المعتمدة في الصاغة المصرية.`,
        canonicalOverride: `${baseUrl}${canPath}`,
        hreflangsOverride: [
          { lang: 'ar', href: `${baseUrl}/al-sagha/category/${cat.slug}` },
          { lang: 'en', href: `${baseUrl}/en/al-sagha/category/${cat.slug}` },
          { lang: 'x-default', href: `${baseUrl}/al-sagha/category/${cat.slug}` },
        ],
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: label, path: canPath },
          ]),
        ],
        h1Summary: label,
      });
    }

    // 6. Governorate / Location Landings (Anti-Thin-Content Gate: 404 when approved item count === 0)
    if (first === 'location' || first === 'governorate') {
      const gov = db
        .prepare(
          "SELECT * FROM sagha_locations WHERE LOWER(slug) = ? AND level = 'governorate' AND is_active = 1 LIMIT 1"
        )
        .get(slug.toLowerCase()) as any;
      if (!gov) return make404();

      const counts = countApprovedSaghaItemsForScope(db, { governorateId: Number(gov.id) }, nowIso);
      if (counts.totalCount === 0) {
        return make404();
      }

      const canPath = `${langPrefix}/al-sagha/location/${gov.slug}`;
      const label = isEn ? gov.name_en : gov.name_ar;
      return make200({
        title: isEn
          ? `Gold Shops & Used Gold in ${gov.name_en}, Egypt | نبض الذهب مباشر Al-Sagha`
          : `محلات الصاغة والذهب المستعمل في محافظة ${gov.name_ar} | نبض الذهب مباشر`,
        description: isEn
          ? `Discover ${counts.totalCount} verified gold shops, active jewelry stores, and moderated used gold listings in ${gov.name_en}.`
          : `دليل محلات الذهب والمتاجر المعتمدة وإعلانات الذهب المستعمل (${counts.totalCount} عنصر نشط) في محافظة ${gov.name_ar}.`,
        canonicalOverride: `${baseUrl}${canPath}`,
        hreflangsOverride: [
          { lang: 'ar', href: `${baseUrl}/al-sagha/location/${gov.slug}` },
          { lang: 'en', href: `${baseUrl}/en/al-sagha/location/${gov.slug}` },
          { lang: 'x-default', href: `${baseUrl}/al-sagha/location/${gov.slug}` },
        ],
        schemas: [
          buildCrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: homePath },
            { name: isEn ? 'Al-Sagha' : 'الصاغة', path: saghaRootPath },
            { name: label, path: canPath },
          ]),
        ],
        h1Summary: label,
      });
    }
  }

  return make404();
}
