import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const storesDir = path.join(root, 'resources', 'stores');
const metaRoot = path.join(storesDir, 'metadata');

export const MULTILINGUAL_STORE_DATA = {
  ar: {
    langName: 'العربية (Primary)',
    dir: 'rtl',
    googleLocale: 'ar',
    appleLocale: 'ar-SA',
    huaweiLocale: 'ar-EG',
    uiRoutePrefix: '',
    apple: {
      name: 'نبض الذهب مباشر - سعر الذهب',
      subtitle: 'سعر الذهب بالثانية وعيار 21',
      keywords: 'سعر الذهب,الذهب اليوم,مصر,السعودية,الامارات,عيار21,عيار24,دولار الصاغة,سبائك,جنيه ذهب,فضة,بيتكوين',
      promo: 'تابع سعر الذهب بالثانية في مصر والسعودية والإمارات مع مؤشر دولار الصاغة والفجوة السعرية وحاسبات السبائك وزكاة الذهب مجاناً.',
    },
    google: {
      title: 'نبض الذهب مباشر - سعر الذهب',
      shortDescription: 'نبض الذهب مباشر - سعر الذهب بالثانية في مصر والسعودية والإمارات وعيار 21 لحظياً',
    },
    huawei: {
      appName: 'نبض الذهب مباشر - سعر الذهب بالثانية',
      briefIntroduction: 'سعر الذهب بالثانية في مصر والسعودية والإمارات وعيار 21 ودولار الصاغة وحاسباته',
    },
    fullDescription: `نبض الذهب مباشر - سعر الذهب بالثانية لحظة بلحظة في مصر والسعودية والإمارات وأكثر من 63 دولة حول العالم بدقة فائقة وتصميم بلوري فائق السرعة.

تابع لحظياً دون تأخير:
• سعر الذهب بالثانية (XAU/USD) والفضة (XAG/USD) والدولار واليورو والبيتكوين (BTC).
• أسعار الذهب اليوم في مصر: عيار 24، عيار 22، عيار 21، عيار 18، عيار 14، وسعر الجنيه الذهب بالعملة المحلية والدولار.
• مؤشر الفجوة السعرية ودولار الصاغة في مصر: اعرف الفارق بين سعر الصاغة المحلي والسعر الرسمي العالمي وسعر التحوط المضمّن فورياً.
• أسعار الذهب في السعودية والإمارات والكويت وقطر والبحرين وعُمان والأردن والعراق والمغرب و60+ دولة.
• حاسبة أسعار السبائك والجنيهات والأوزان المخصصة (1 جم حتى 1 كجم) مع بطاقة مشاركة أنيقة عبر واتساب وتيليجرام.
• حاسبة الذهب والمصنعية والدمغة + حاسبة زكاة الذهب الشرعية المعتمدة (نصاب 85 جرام عيار 24 بنسبة 2.5%).
• التحليل الفني المباشر ومؤشرات السوق والرسوم البيانية التفاعلية + محفظتك الشخصية + تنبيهات الأسعار الفورية.

الدعم: support@goldpulselive.com | الموقع: https://goldpulselive.com | الخصوصية: https://goldpulselive.com/privacy`,
    banner: {
      pill: 'بث مباشر بالثانية • مصر والسعودية والإمارات',
      titleStart: 'نبض ',
      titleGold: 'الذهب مباشر',
      subtitle: 'سعر الذهب اليوم عيار 24 و21، دولار الصاغة والفجوة السعرية، الفضة، الفوركس والبيتكوين',
    },
    shots: [
      { id: '01-live-gold-karats', badge: 'تحديث بالثانية • مصر والسعودية والإمارات', title: 'سعر الذهب بالثانية وعيارات 24 و21 في مصر والسعودية والإمارات', subtitle: 'الأونصة العالمية والفضة والفوركس والبيتكوين في شاشة بلورية فائقة السرعة' },
      { id: '02-egypt-sagha-gap', badge: 'مؤشر الصاغة الحصري في مصر', title: 'مؤشر دولار الصاغة والفجوة السعرية في مصر لحظياً', subtitle: 'قارن سعر الصاغة المحلي بالسعر العادل العالمي واعرف دولار التحوط فوراً' },
      { id: '03-live-chart-technical', badge: 'رسوم بيانية تفاعلية وتحليل فني', title: 'الشارت التفاعلي المباشر والتحليل الفني بالذكاء والسوق الحي', subtitle: 'بدّل لحظياً بين شارت الذهب والفضة والبيتكوين والعملات بلمسة واحدة' },
      { id: '04-calculators-bullion-zakat', badge: '17 أداة وحاسبة دقيقة', title: 'حاسبة السبائك والأوزان والمصنعية وزكاة الذهب', subtitle: 'احسب أسعار السبائك والجنيهات والمصنعية ونصاب زكاة الذهب الشرعي بدقة' },
      { id: '05-global-63-countries', badge: 'تغطية شاملة لأكثر من 63 دولة', title: 'أكثر من 63 دولة عالمية + أسعار الفضة والفوركس والبيتكوين', subtitle: 'أسعار الذهب في السعودية والإمارات والكويت وقطر والعملات الرقمية لحظياً' },
      { id: '06-live-portfolio-alerts', badge: 'محفظتك الذهبية وتنبيهات فورية', title: 'محفظتك الذهبية الحية وتنبيهات الأسعار الفورية', subtitle: 'تابع قيمة مقتنياتك من الذهب وأرباحك اليومية وتنبيهات الأسعار لحظة بلحظة' },
    ],
  },

  'en-US': {
    langName: 'English (US)',
    dir: 'ltr',
    googleLocale: 'en-US',
    appleLocale: 'en-US',
    huaweiLocale: 'en-US',
    uiRoutePrefix: '/en',
    apple: {
      name: 'Gold Pulse Live - Gold price',
      subtitle: 'Live 24K & 21K Spot Gold Rates',
      keywords: 'gold price,live gold,xauusd,24k,21k,egypt gold,saudi gold,uae gold,bullion,silver,zakat,calculator',
      promo: 'Track live per-second gold prices (XAU/USD), 24K/21K rates across 63+ countries, Egypt Sagha gap, bullion & Zakat calculators, silver & BTC.',
    },
    google: {
      title: 'Gold Pulse Live - Gold price',
      shortDescription: 'Live gold price per second in Egypt, KSA, UAE & world, XAU/USD & calculators',
    },
    huawei: {
      appName: 'Gold Pulse Live - Gold price',
      briefIntroduction: 'Live per-second gold prices in Egypt, Saudi Arabia, UAE, 24K/21K, silver & BTC',
    },
    fullDescription: `Gold Pulse Live delivers real-time per-second spot gold prices (XAU/USD), silver (XAG/USD), forex rates, and Bitcoin (BTC) alongside local 24K, 22K, 21K, 18K & 14K gold prices in Egypt, Saudi Arabia, UAE, and 63+ countries worldwide.

Key Features:
• Per-second global Gold (XAU/USD), Silver (XAG/USD), USD/EGP, EUR/USD & Bitcoin (BTC) tracking.
• Live Egypt gold prices (24K, 22K, 21K, 18K, 14K & Gold Pound) + exclusive Egypt Fair Price Gap & Implied Sagha Dollar monitor.
• Multi-country gold & gram weight tables (1g to 1kg) for Saudi Arabia, UAE, Kuwait, Qatar, Jordan, Bahrain, Oman, Turkey, India, Europe & US.
• 17 Precision Financial Calculators: Bullion bars, making fees, hallmark taxes & Islamic Gold Zakat (85g 24K Nisab at 2.5%).
• Live interactive multi-asset charts, technical market indicators, personal gold portfolio & instant price alerts.

Support: support@goldpulselive.com | Web: https://goldpulselive.com | Privacy: https://goldpulselive.com/privacy`,
    banner: {
      pill: 'LIVE PER SECOND • 63+ COUNTRIES',
      titleStart: 'Gold ',
      titleGold: 'Pulse Live',
      subtitle: 'Real-Time XAU/USD, 24K & 21K Gold in Egypt, KSA & UAE, Silver, Forex & BTC',
    },
    shots: [
      { id: '01-live-gold-karats', badge: 'REAL-TIME PER SECOND • 63+ COUNTRIES', title: 'Live Spot Gold, 24K & 21K Prices Across Egypt, KSA & UAE', subtitle: 'Track XAU/USD, Silver, Forex & Bitcoin inside a crisp 3D glass dashboard' },
      { id: '02-egypt-sagha-gap', badge: 'EXCLUSIVE EGYPT MARKET MONITOR', title: 'Egypt Fair Price Gap & Live Implied Sagha Dollar', subtitle: 'Compare local Egypt Sagha prices against live global parity in real time' },
      { id: '03-live-chart-technical', badge: 'INTERACTIVE CHARTS & TECHNICALS', title: 'Live Multi-Asset Charts & Real-Time Technical Analysis', subtitle: 'Switch smoothly between Gold, Silver, Bitcoin & Forex with key support/resistance' },
      { id: '04-calculators-bullion-zakat', badge: '17 SMART GOLD CALCULATORS', title: 'Bullion Weights, Making Fee & Gold Zakat Calculator', subtitle: 'Calculate bars, coins, making fees & 2.5% Gold Zakat (85g 24K) instantly' },
      { id: '05-global-63-countries', badge: 'GLOBAL COVERAGE • 63+ MARKETS', title: '63+ Global Countries + Live Silver, Forex & Bitcoin', subtitle: 'Instant gram prices in Saudi Arabia, UAE, Kuwait, Qatar, Europe & worldwide' },
      { id: '06-live-portfolio-alerts', badge: 'PERSONAL GOLD PORTFOLIO & ALERTS', title: 'Track Your Live Gold Holdings & Instant Price Alerts', subtitle: 'Monitor daily profit/loss on your bars & coins with real-time target alerts' },
    ],
  },

  'fr-FR': {
    langName: 'Français',
    dir: 'ltr',
    googleLocale: 'fr-FR',
    appleLocale: 'fr-FR',
    huaweiLocale: 'fr-FR',
    uiRoutePrefix: '/en',
    apple: {
      name: 'Gold Pulse Live - Prix Or',
      subtitle: 'Cours Or 24K/21K en Direct',
      keywords: 'prix or,cours or,xauusd,24k,21k,or maroc,or algerie,or tunisie,lingot,argent,bitcoin,calculatrice',
      promo: 'Suivez le prix de l’or en direct par seconde (XAU/USD), 24K/21K/18K dans 63+ pays, argent, forex, Bitcoin et calculatrices de lingots.',
    },
    google: {
      title: 'Gold Pulse Live - Prix de l’Or',
      shortDescription: 'Cours de l’or en direct 24K/21K/18K dans 63+ pays, XAU/USD, argent & Bitcoin',
    },
    huawei: {
      appName: 'Gold Pulse Live - Cours de l’Or en Direct',
      briefIntroduction: 'Prix de l’or par seconde 24K/21K/18K dans 63+ pays, XAU/USD, argent & Bitcoin',
    },
    fullDescription: `Gold Pulse Live affiche le cours de l’or en temps réel (XAU/USD), l’argent (XAG/USD), les devises et le Bitcoin (BTC), ainsi que le prix du gramme d’or 24K, 22K, 21K et 18K dans plus de 63 pays (Maroc, Algérie, Tunisie, France, Égypte, Arabie Saoudite, Émirats et monde).

Fonctionnalités clés :
• Cours mondial de l’or (XAU/USD), argent, EUR/USD et Bitcoin actualisés en continu.
• Prix par carat (24K, 22K, 21K, 18K, 14K) et tableaux de poids (1g à 1kg).
• Indicateur exclusif d’écart de prix et dollar local en Égypte.
• 17 calculatrices : lingots, frais de fabrication et calculatrice de Zakat sur l’or (85g 24K à 2,5%).
• Graphiques interactifs, analyse technique en direct, portefeuille personnel et alertes de prix.

Support : support@goldpulselive.com | Web : https://goldpulselive.com`,
    banner: {
      pill: 'COURS EN DIRECT • 63+ PAYS',
      titleStart: 'Gold ',
      titleGold: 'Pulse Live',
      subtitle: 'Prix de l’Or 24K/21K/18K en Direct, XAU/USD, Argent, Forex & Bitcoin',
    },
    shots: [
      { id: '01-live-gold-karats', badge: 'COURS EN DIRECT • 63+ PAYS', title: 'Prix de l’Or par Seconde en 24K, 21K et 18K', subtitle: 'Suivez XAU/USD, Argent, Forex et Bitcoin dans une interface cristalline 3D' },
      { id: '02-egypt-sagha-gap', badge: 'ANALYSE DE MARCHÉ EN DIRECT', title: 'Écart de Prix Local vs Parité Mondiale en Temps Réel', subtitle: 'Comparez instantanément le prix local au cours international de l’once' },
      { id: '03-live-chart-technical', badge: 'GRAPHIQUES & ANALYSE TECHNIQUE', title: 'Graphiques Interactifs et Analyse Technique en Direct', subtitle: 'Passez de l’Or à l’Argent, Bitcoin et Forex avec supports et résistances clés' },
      { id: '04-calculators-bullion-zakat', badge: '17 CALCULATRICES DE PRÉCISION', title: 'Calculatrice de Lingots, Frais et Zakat sur l’Or', subtitle: 'Estimez le prix au gramme, les lingots et la Zakat (85g 24K) en un clic' },
      { id: '05-global-63-countries', badge: 'COUVERTURE MONDIALE • 63+ PAYS', title: 'Plus de 63 Pays + Argent, Devises et Bitcoin', subtitle: 'Maroc, Algérie, Tunisie, France, Émirats, Arabie Saoudite et marché mondial' },
      { id: '06-live-portfolio-alerts', badge: 'PORTEFEUILLE & ALERTES DE PRIX', title: 'Votre Portefeuille d’Or en Direct et Alertes Instantanées', subtitle: 'Suivez la valeur de vos lingots et vos gains quotidiens en temps réel' },
    ],
  },

  'tr-TR': {
    langName: 'Türkçe',
    dir: 'ltr',
    googleLocale: 'tr-TR',
    appleLocale: 'tr',
    huaweiLocale: 'tr-TR',
    uiRoutePrefix: '/en',
    apple: {
      name: 'Gold Pulse Live - Altın Fiyat',
      subtitle: 'Anlık 24K/22K/21K Altın & Ons',
      keywords: 'altin fiyati,canli altin,gram altin,ons altin,xauusd,24 ayar,22 ayar,gumus,dolar,bitcoin,hesapla',
      promo: 'Anlık ons altın (XAU/USD), 63+ ülkede 24K/22K/21K gram altın fiyatları, gümüş, döviz, Bitcoin ve zekat/külçe hesaplayıcıları.',
    },
    google: {
      title: 'Gold Pulse Live - Canlı Altın',
      shortDescription: 'Saniyelik canlı altın fiyatları (XAU/USD), 24K/22K/21K gram altın, gümüş & BTC',
    },
    huawei: {
      appName: 'Gold Pulse Live - Canlı Altın Fiyatları',
      briefIntroduction: 'Saniyelik canlı ons ve gram altın (24K/22K/21K), gümüş, döviz, BTC & araçlar',
    },
    fullDescription: `Gold Pulse Live ile küresel ons altın (XAU/USD), gümüş (XAG/USD), döviz kurları ve Bitcoin (BTC) fiyatlarını saniye saniye takip edin; Türkiye, Mısır, Suudi Arabistan, BAE ve 63+ ülkede 24K, 22K, 21K ve 18K gram altın değerlerini anında görün.

Öne Çıkan Özellikler:
• Saniyelik canlı Altın (XAU/USD), Gümüş, Döviz ve Bitcoin ekranı.
• 24K, 22K, 21K, 18K, 14K gram fiyatları ve 1g–1kg külçe fiyat tabloları.
• 17 Akıllı Hesaplayıcı: Külçe altın, işçilik ve İslami Altın Zekatı hesaplama (85g 24K / %2,5).
• Canlı interaktif grafikler, teknik analiz göstergeleri, kişisel altın portföyü ve anlık fiyat alarmları.

Destek: support@goldpulselive.com | Web: https://goldpulselive.com`,
    banner: {
      pill: 'SANİYELİK CANLI VERİ • 63+ ÜLKE',
      titleStart: 'Gold ',
      titleGold: 'Pulse Live',
      subtitle: 'Canlı Ons ve Gram Altın (24K/22K/21K), Gümüş, Döviz, Bitcoin ve Hesaplayıcılar',
    },
    shots: [
      { id: '01-live-gold-karats', badge: 'SANİYELİK CANLI ALTIN • 63+ ÜLKE', title: 'Anlık Ons Altın, 24K, 22K ve 21K Gram Fiyatları', subtitle: 'Altın, Gümüş, Döviz ve Bitcoin tek bir 3D kristal ekranda' },
      { id: '02-egypt-sagha-gap', badge: 'YEREL PİYASA FARK ANALİZİ', title: 'Yerel Piyasa ve Küresel Adil Fiyat Farkı Göstergesi', subtitle: 'Yerel piyasa fiyatını küresel ons paritesiyle anlık karşılaştırın' },
      { id: '03-live-chart-technical', badge: 'CANLI GRAFİK VE TEKNİK ANALİZ', title: 'Etkileşimli Canlı Grafikler ve Teknik Göstergeler', subtitle: 'Altın, Gümüş, Bitcoin ve Döviz için destek/direnç seviyelerini izleyin' },
      { id: '04-calculators-bullion-zakat', badge: '17 AKILLI ALTIN HESAPLAYICI', title: 'Külçe, İşçilik ve Altın Zekatı Hesaplayıcı', subtitle: 'Gram ağırlıkları, işçilik maliyeti ve 85g zekat hesabını saniyede yapın' },
      { id: '05-global-63-countries', badge: 'KÜRESEL KAPSAM • 63+ ÜLKE', title: '63+ Ülke Altın Fiyatları + Gümüş, Döviz ve Bitcoin', subtitle: 'Suudi Arabistan, BAE, Mısır, Türkiye ve dünya piyasaları anlık cebinizde' },
      { id: '06-live-portfolio-alerts', badge: 'ALTIN PORTFÖYÜ VE FİYAT ALARMI', title: 'Canlı Altın Portföyünüz ve Anlık Fiyat Alarmları', subtitle: 'Altın birikimlerinizin güncel değerini ve günlük kâr/zararını takip edin' },
    ],
  },

  'de-DE': {
    langName: 'Deutsch',
    dir: 'ltr',
    googleLocale: 'de-DE',
    appleLocale: 'de-DE',
    huaweiLocale: 'de-DE',
    uiRoutePrefix: '/en',
    apple: {
      name: 'Gold Pulse Live - Goldpreis',
      subtitle: 'Live Goldkurs 24K/21K & XAU',
      keywords: 'goldpreis,goldkurs,xauusd,24k,goldbarren,silberpreis,bitcoin,forex,rechner,edelmetalle,live',
      promo: 'Sekundengenauer Goldpreis (XAU/USD), 24K/21K/18K Grammkurse in 63+ Ländern, Silber, Forex, Bitcoin, Charts & Portfolio.',
    },
    google: {
      title: 'Gold Pulse Live - Goldpreis',
      shortDescription: 'Live Goldpreis pro Sekunde (XAU/USD), 24K/21K in 63+ Ländern, Silber & Bitcoin',
    },
    huawei: {
      appName: 'Gold Pulse Live - Live Goldpreis & Rechner',
      briefIntroduction: 'Sekundengenauer Goldkurs (XAU/USD), 24K/21K in 63+ Ländern, Silber & Bitcoin',
    },
    fullDescription: `Gold Pulse Live liefert den aktuellen Goldpreis pro Sekunde (XAU/USD), Silber (XAG/USD), Devisen und Bitcoin (BTC) sowie lokale Grammpreise für 24K, 22K, 21K und 18K Gold in über 63 Ländern weltweit.

Highlights:
• Echtzeit-Kurse für Gold (XAU/USD), Silber, EUR/USD & Bitcoin.
• Karat- und Gewichtstabellen (1g bis 1kg) für 63+ Länder.
• 17 Finanz- und Edelmetallrechner für Goldbarren, Münzen, Gebühren & Gold-Zakat.
• Interaktive Live-Charts, technische Indikatoren, persönliches Gold-Portfolio & Preisalarme.

Support: support@goldpulselive.com | Web: https://goldpulselive.com`,
    banner: {
      pill: 'ECHTZEIT-KURSE • 63+ LÄNDER',
      titleStart: 'Gold ',
      titleGold: 'Pulse Live',
      subtitle: 'Live Goldpreis (XAU/USD), 24K & 21K Grammpreise, Silber, Forex & Bitcoin',
    },
    shots: [
      { id: '01-live-gold-karats', badge: 'LIVE PRO SEKUNDE • 63+ LÄNDER', title: 'Echtzeit-Goldpreis (XAU/USD), 24K & 21K Grammwerte', subtitle: 'Gold, Silber, Devisen & Bitcoin in einem modernen 3D-Kristall-Dashboard' },
      { id: '02-egypt-sagha-gap', badge: 'MARKTPARITÄT & SPREAD-ANALYSE', title: 'Lokaler Goldpreis vs. Weltmarkt-Parität in Echtzeit', subtitle: 'Vergleichen Sie sofort den lokalen Handelspreis mit dem Spot-Weltmarktpreis' },
      { id: '03-live-chart-technical', badge: 'INTERAKTIVE CHARTS & ANALYSE', title: 'Live-Charts & Technische Marktanalyse für Edelmetalle', subtitle: 'Wechseln Sie sofort zwischen Gold, Silber, Bitcoin & Forex inklusive Marken' },
      { id: '04-calculators-bullion-zakat', badge: '17 PRÄZISIONS-RECHNER', title: 'Goldbarren-, Gewichts-, Gebühren- & Zakat-Rechner', subtitle: 'Berechnen Sie Barren, Münzen und exakte Grammpreise mit einem Klick' },
      { id: '05-global-63-countries', badge: 'WELTWEITE ABDECKUNG • 63+ LÄNDER', title: 'Über 63 Länder + Live Silber, Forex & Bitcoin', subtitle: 'Aktuelle Goldkurse für Europa, VAE, Saudi-Arabien, Ägypten & weltweit' },
      { id: '06-live-portfolio-alerts', badge: 'GOLD-PORTFOLIO & PREISALARME', title: 'Ihr Live-Goldportfolio & Sofortige Preisalarme', subtitle: 'Verfolgen Sie Wertentwicklung und Zielkurse Ihrer Bestände in Echtzeit' },
    ],
  },

  'es-ES': {
    langName: 'Español',
    dir: 'ltr',
    googleLocale: 'es-ES',
    appleLocale: 'es-ES',
    huaweiLocale: 'es-ES',
    uiRoutePrefix: '/en',
    apple: {
      name: 'Gold Pulse Live - Precio Oro',
      subtitle: 'Oro 24K/21K y XAU/USD en Vivo',
      keywords: 'precio oro,oro hoy,xauusd,24k,21k,oro gramo,plata,bitcoin,forex,lingotes,calculadora oro',
      promo: 'Consulta el precio del oro al segundo (XAU/USD), 24K/21K/18K en 63+ países, plata, divisas, Bitcoin, gráficos y calculadoras.',
    },
    google: {
      title: 'Gold Pulse Live - Precio Oro',
      shortDescription: 'Precio del oro al segundo en 63+ países, XAU/USD, 24K/21K, plata y Bitcoin',
    },
    huawei: {
      appName: 'Gold Pulse Live - Precio del Oro en Vivo',
      briefIntroduction: 'Precio del oro al segundo (XAU/USD), 24K/21K en 63+ países, plata y Bitcoin',
    },
    fullDescription: `Gold Pulse Live ofrece el precio del oro en vivo al segundo (XAU/USD), plata (XAG/USD), divisas y Bitcoin (BTC), junto con cotizaciones locales de oro 24K, 22K, 21K y 18K en más de 63 países.

Funciones principales:
• Cotización al segundo de Oro (XAU/USD), Plata, EUR/USD y Bitcoin.
• Precios por quilate (24K, 22K, 21K, 18K, 14K) y tablas por peso (1g a 1kg).
• 17 calculadoras de precisión para lingotes, monedas, comisiones y Zakat de oro.
• Gráficos interactivos en vivo, análisis técnico, portafolio personal y alertas instantáneas.

Soporte: support@goldpulselive.com | Web: https://goldpulselive.com`,
    banner: {
      pill: 'PRECIO AL SEGUNDO • 63+ PAÍSES',
      titleStart: 'Gold ',
      titleGold: 'Pulse Live',
      subtitle: 'Oro 24K y 21K en Tiempo Real, XAU/USD, Plata, Divisas y Bitcoin',
    },
    shots: [
      { id: '01-live-gold-karats', badge: 'EN VIVO AL SEGUNDO • 63+ PAÍSES', title: 'Precio del Oro al Segundo: 24K, 21K y XAU/USD', subtitle: 'Sigue Oro, Plata, Forex y Bitcoin en un panel cristalino 3D ultrarrápido' },
      { id: '02-egypt-sagha-gap', badge: 'MONITOR DE BRECHA DE PRECIO', title: 'Precio Local vs. Paridad Mundial en Tiempo Real', subtitle: 'Compara el precio local frente a la onza global al instante' },
      { id: '03-live-chart-technical', badge: 'GRÁFICOS Y ANÁLISIS TÉCNICO', title: 'Gráficos Interactivos y Análisis Técnico en Vivo', subtitle: 'Cambia entre Oro, Plata, Bitcoin y Divisas con soportes y resistencias' },
      { id: '04-calculators-bullion-zakat', badge: '17 CALCULADORAS DE ORO', title: 'Calculadora de Lingotes, Pesos y Tarifas de Oro', subtitle: 'Calcula lingotes, gramos exactos y comisiones al instante' },
      { id: '05-global-63-countries', badge: 'COBERTURA GLOBAL • 63+ PAÍSES', title: 'Más de 63 Países + Plata, Divisas y Bitcoin', subtitle: 'Cotizaciones actualizadas en Europa, Arabia Saudita, EAU, Egipto y el mundo' },
      { id: '06-live-portfolio-alerts', badge: 'PORTAFOLIO Y ALERTAS EN VIVO', title: 'Tu Portafolio de Oro en Vivo y Alertas Instantáneas', subtitle: 'Controla el valor diario de tu oro y recibe alertas al alcanzar tu objetivo' },
    ],
  },

  id: {
    langName: 'Bahasa Indonesia',
    dir: 'ltr',
    googleLocale: 'id',
    appleLocale: 'id',
    huaweiLocale: 'id-ID',
    uiRoutePrefix: '/en',
    apple: {
      name: 'Gold Pulse Live - Harga Emas',
      subtitle: 'Harga Emas 24K/21K & XAU Live',
      keywords: 'harga emas,emas hari ini,xauusd,24k,21k,perak,bitcoin,zakat emas,kalkulator emas,logam mulia',
      promo: 'Pantau harga emas per detik (XAU/USD), emas 24K/21K di 63+ negara, perak, forex, Bitcoin, serta kalkulator logam mulia & zakat emas.',
    },
    google: {
      title: 'Gold Pulse Live - Harga Emas',
      shortDescription: 'Harga emas live per detik di 63+ negara, XAU/USD, 24K/21K, perak & zakat emas',
    },
    huawei: {
      appName: 'Gold Pulse Live - Harga Emas Hari Ini Live',
      briefIntroduction: 'Harga emas live per detik (XAU/USD), 24K/21K, perak, BTC & kalkulator zakat',
    },
    fullDescription: `Gold Pulse Live menyajikan harga emas dunia real-time per detik (XAU/USD), perak (XAG/USD), kurs forex, dan Bitcoin (BTC) beserta harga emas 24K, 22K, 21K, dan 18K di lebih dari 63 negara.

Fitur Utama:
• Pembaruan detik demi detik untuk Emas (XAU/USD), Perak, Kurs Mata Uang & Bitcoin.
• Harga emas per gram (24K, 22K, 21K, 18K, 14K) serta tabel berat 1g hingga 1kg.
• 17 Kalkulator Pintar: Batangan emas, ongkos buat, dan Kalkulator Zakat Emas (Nisab 85g 24K, 2,5%).
• Grafik interaktif langsung, analisis teknikal, portofolio emas pribadi & notifikasi harga instan.

Dukungan: support@goldpulselive.com | Web: https://goldpulselive.com`,
    banner: {
      pill: 'LIVE PER DETIK • 63+ NEGARA',
      titleStart: 'Gold ',
      titleGold: 'Pulse Live',
      subtitle: 'Harga Emas 24K & 21K Real-Time, XAU/USD, Perak, Forex, Bitcoin & Zakat Emas',
    },
    shots: [
      { id: '01-live-gold-karats', badge: 'UPDATE PER DETIK • 63+ NEGARA', title: 'Harga Emas Live 24K, 21K & XAU/USD Hari Ini', subtitle: 'Pantau Emas, Perak, Forex & Bitcoin dalam antarmuka kaca 3D super cepat' },
      { id: '02-egypt-sagha-gap', badge: 'MONITOR SELISIH HARGA PASAR', title: 'Perbandingan Harga Emas Lokal vs Harga Dunia Live', subtitle: 'Lihat selisih harga pasar lokal terhadap paritas emas global secara langsung' },
      { id: '03-live-chart-technical', badge: 'GRAFIK & ANALISIS TEKNIKAL', title: 'Grafik Interaktif Live & Indikator Teknikal Pasar', subtitle: 'Beralih cepat antara Emas, Perak, Bitcoin & Forex lengkap dengan support/resistance' },
      { id: '04-calculators-bullion-zakat', badge: '17 KALKULATOR EMAS AKURAT', title: 'Kalkulator Logam Mulia, Ongkos & Zakat Emas', subtitle: 'Hitung harga batangan emas dan Zakat Emas Syariah (85g 24K / 2,5%) instan' },
      { id: '05-global-63-countries', badge: 'CAKUPAN GLOBAL • 63+ NEGARA', title: '63+ Negara Dunia + Harga Perak, Forex & Bitcoin', subtitle: 'Pantau harga emas di Indonesia, Arab Saudi, UEA, Mesir & pasar internasional' },
      { id: '06-live-portfolio-alerts', badge: 'PORTOFOLIO EMAS & NOTIFIKASI', title: 'Portofolio Emas Pribadi & Peringatan Harga Instan', subtitle: 'Pantau nilai aset emas dan keuntungan harian Anda secara real-time' },
    ],
  },

  'hi-IN': {
    langName: 'हिन्दी (Hindi)',
    dir: 'ltr',
    googleLocale: 'hi-IN',
    appleLocale: 'hi',
    huaweiLocale: 'hi-IN',
    uiRoutePrefix: '/en',
    apple: {
      name: 'Gold Pulse Live - गोल्ड रेट',
      subtitle: 'लाइव 24K/22K/21K सोना भाव',
      keywords: 'gold rate,sona bhav,24k gold,22k gold,xauusd,silver rate,bitcoin,bullion,calculator,live gold',
      promo: 'हर सेकंड लाइव गोल्ड रेट (XAU/USD), 63+ देशों में 24K/22K/21K सोने का भाव, चांदी, फॉरेक्स, बिटकॉइन और गोल्ड कैलकुलेटर।',
    },
    google: {
      title: 'Gold Pulse Live - गोल्ड रेट',
      shortDescription: 'हर सेकंड लाइव सोना भाव (XAU/USD), 24K/22K/21K, चांदी, फॉरेक्स और कैलकुलेटर',
    },
    huawei: {
      appName: 'Gold Pulse Live - लाइव गोल्ड रेट और कैलकुलेटर',
      briefIntroduction: 'हर सेकंड लाइव सोना भाव 24K/22K/21K, XAU/USD, चांदी, बिटकॉइन और 63+ देश',
    },
    fullDescription: `Gold Pulse Live आपको हर सेकंड लाइव ग्लोबल गोल्ड प्राइस (XAU/USD), चांदी (XAG/USD), फॉरेक्स और बिटकॉइन (BTC) के साथ 63+ देशों में 24K, 22K, 21K और 18K सोने का ताज़ा भाव देता है।

मुख्य विशेषताएं:
• हर सेकंड लाइव गोल्ड (XAU/USD), सिल्वर, फॉरेक्स और बिटकॉइन अपडेट।
• 24K, 22K, 21K, 18K और 14K ग्राम रेट तथा 1g से 1kg बुलियन टेबल।
• 17 सटीक कैलकुलेटर: बुलियन, मेकिंग चार्ज और गोल्ड जकात कैलकुलेटर।
• लाइव इंटरैक्टिव चार्ट, टेक्निकल एनालिसिस, पर्सनल गोल्ड पोर्टफोलियो और प्राइस अलर्ट।

सहायता: support@goldpulselive.com | वेबसाइट: https://goldpulselive.com`,
    banner: {
      pill: 'लाइव प्रति सेकंड • 63+ देश',
      titleStart: 'Gold ',
      titleGold: 'Pulse Live',
      subtitle: 'लाइव 24K/22K/21K सोने का भाव, XAU/USD, चांदी, फॉरेक्स और बिटकॉइन',
    },
    shots: [
      { id: '01-live-gold-karats', badge: 'हर सेकंड लाइव • 63+ देश', title: 'लाइव गोल्ड रेट: 24K, 22K, 21K और XAU/USD', subtitle: 'सोना, चांदी, फॉरेक्स और बिटकॉइन एक अल्ट्रा-फास्ट 3D क्रिस्टल स्क्रीन में' },
      { id: '02-egypt-sagha-gap', badge: 'लाइव मार्केट गैप मॉनिटर', title: 'स्थानीय गोल्ड रेट बनाम ग्लोबल फेयर प्राइस', subtitle: 'स्थानीय बाजार भाव की ग्लोबल स्पॉट रेट से तुरंत तुलना करें' },
      { id: '03-live-chart-technical', badge: 'इंटरैक्टिव चार्ट और एनालिसिस', title: 'लाइव मल्टी-एसेट चार्ट और टेक्निकल इंडिकेटर्स', subtitle: 'गोल्ड, सिल्वर, बिटकॉइन और फॉरेक्स चार्ट तुरंत बदलें' },
      { id: '04-calculators-bullion-zakat', badge: '17 स्मार्ट गोल्ड कैलकुलेटर', title: 'बुलियन, वजन, मेकिंग चार्ज और गोल्ड कैलकुलेटर', subtitle: 'सोने के बार, सिक्के और सटीक ग्राम कीमत तुरंत गणना करें' },
      { id: '05-global-63-countries', badge: 'ग्लोबल कवरेज • 63+ देश', title: '63+ देश + लाइव चांदी, फॉरेक्स और बिटकॉइन', subtitle: 'भारत, दुबई (UAE), सऊदी अरब, मिस्र और दुनिया भर के लाइव रेट्स' },
      { id: '06-live-portfolio-alerts', badge: 'गोल्ड पोर्टफोलियो और अलर्ट', title: 'अपना लाइव गोल्ड पोर्टफोलियो और प्राइस अलर्ट ट्रैक करें', subtitle: 'अपने सोने के मूल्य और दैनिक लाभ-हानि की रीयल-टाइम निगरानी करें' },
    ],
  },

  'ru-RU': {
    langName: 'Русский',
    dir: 'ltr',
    googleLocale: 'ru-RU',
    appleLocale: 'ru',
    huaweiLocale: 'ru-RU',
    uiRoutePrefix: '/en',
    apple: {
      name: 'Gold Pulse Live - Цена Золота',
      subtitle: 'Курс Золота 24K/21K Онлайн',
      keywords: 'цена золота,курс золота,xauusd,золото 999,серебро,биткоин,форекс,слитки,калькулятор золота',
      promo: 'Онлайн цена золота каждую секунду (XAU/USD), курсы 24K/21K в 63+ странах, серебро, форекс, Bitcoin, графики и портфель.',
    },
    google: {
      title: 'Gold Pulse Live - Цена Золота',
      shortDescription: 'Цена золота онлайн по секундам (XAU/USD), 24K/21K в 63+ странах, серебро и BTC',
    },
    huawei: {
      appName: 'Gold Pulse Live - Цена Золота Онлайн',
      briefIntroduction: 'Цена золота по секундам (XAU/USD), 24K/21K в 63+ странах, серебро и Bitcoin',
    },
    fullDescription: `Gold Pulse Live показывает мировую цену золота в реальном времени (XAU/USD), серебро (XAG/USD), курсы валют и Bitcoin (BTC), а также стоимость грамма золота 24K, 22K, 21K и 18K в более чем 63 странах мира (ОАЭ, Саудовская Аравия, Египет, Европа и др.).

Возможности:
• Обновление цен на Золото (XAU/USD), Серебро, Форекс и Bitcoin каждую секунду.
• Цены по пробам (24K, 22K, 21K, 18K, 14K) и таблицы веса от 1г до 1кг.
• 17 точных калькуляторов слитков, наценок и золотых инвестиций.
• Интерактивные графики, теханализ, личный золотой портфель и мгновенные уведомления.

Поддержка: support@goldpulselive.com | Сайт: https://goldpulselive.com`,
    banner: {
      pill: 'ОНЛАЙН КАЖДУЮ СЕКУНДУ • 63+ СТРАН',
      titleStart: 'Gold ',
      titleGold: 'Pulse Live',
      subtitle: 'Цена Золота 24K и 21K Онлайн, XAU/USD, Серебро, Форекс и Bitcoin',
    },
    shots: [
      { id: '01-live-gold-karats', badge: 'ОНЛАЙН • 63+ СТРАН МИРА', title: 'Цена Золота по Секундам: 24K, 21K и XAU/USD', subtitle: 'Золото, Серебро, Валюты и Bitcoin в премиальном 3D-интерфейсе' },
      { id: '02-egypt-sagha-gap', badge: 'МОНИТОР РЫНОЧНОГО СПРЕДА', title: 'Локальная Цена vs Мировой Паритет Онлайн', subtitle: 'Мгновенное сравнение локального рынка с мировой ценой унции' },
      { id: '03-live-chart-technical', badge: 'ГРАФИКИ И ТЕХАНАЛИЗ', title: 'Живые Интерактивные Графики и Теханализ', subtitle: 'Переключайтесь между Золотом, Серебром, Bitcoin и Форексом в один клик' },
      { id: '04-calculators-bullion-zakat', badge: '17 ТОЧНЫХ КАЛЬКУЛЯТОРОВ', title: 'Калькулятор Слитков, Веса и Стоимости Золота', subtitle: 'Мгновенный расчёт граммов, слитков, монет и комиссий' },
      { id: '05-global-63-countries', badge: 'ГЛОБАЛЬНОЕ ПОКРЫТИЕ • 63+ СТРАН', title: '63+ Стран Мира + Серебро, Форекс и Bitcoin', subtitle: 'Актуальные цены золота в ОАЭ, Саудовской Аравии, Египте и по всему миру' },
      { id: '06-live-portfolio-alerts', badge: 'ПОРТФЕЛЬ И ЦЕНОВЫЕ АЛЕРТЫ', title: 'Ваш Золотой Портфель Онлайн и Мгновенные Алерты', subtitle: 'Отслеживайте стоимость активов и дневную прибыль в реальном времени' },
    ],
  },

  'zh-CN': {
    langName: '简体中文',
    dir: 'ltr',
    googleLocale: 'zh-CN',
    appleLocale: 'zh-Hans',
    huaweiLocale: 'zh-CN',
    uiRoutePrefix: '/en',
    apple: {
      name: 'Gold Pulse Live - 实时金价',
      subtitle: '24K/21K黄金价格与XAU行情',
      keywords: '金价,黄金价格,实时金价,xauusd,24k黄金,白银,比特币,外汇,金条计算器,国际金价',
      promo: '每秒更新国际现货黄金(XAU/USD)、白银、外汇与比特币，覆盖全球63+国家24K/22K/21K/18K实时克价与金条计算器。',
    },
    google: {
      title: 'Gold Pulse Live - 实时金价',
      shortDescription: '每秒更新国际金价(XAU/USD)、63+国24K/21K克价、白银、外汇、比特币及计算器',
    },
    huawei: {
      appName: 'Gold Pulse Live - 实时黄金价格与贵金属行情',
      briefIntroduction: '每秒实时国际金价(XAU/USD)、63+国24K/21K克价、白银、外汇与比特币行情',
    },
    fullDescription: `Gold Pulse Live 为您提供每秒实时更新的国际现货黄金 (XAU/USD)、白银 (XAG/USD)、外汇汇率与比特币 (BTC) 行情，并覆盖全球 63+ 个国家与地区的 24K、22K、21K、18K 实时黄金克价。

核心功能：
• 每秒实时追踪国际黄金 (XAU/USD)、白银、外汇与比特币价格。
• 精准展示 24K、22K、21K、18K、14K 黄金克价及 1克至1公斤金条重量换算表。
• 17 款专业贵金属计算器：金条价格、工艺费及黄金投资计算。
• 实时交互式多资产K线图表、技术分析指标、个人黄金持仓组合与即时价格提醒。

客服邮箱：support@goldpulselive.com | 官网：https://goldpulselive.com`,
    banner: {
      pill: '每秒实时更新 • 覆盖63+国家',
      titleStart: 'Gold ',
      titleGold: 'Pulse Live',
      subtitle: '实时国际金价 (XAU/USD)、24K/21K克价、白银、外汇与比特币行情',
    },
    shots: [
      { id: '01-live-gold-karats', badge: '每秒实时行情 • 覆盖63+国家', title: '实时国际金价与 24K / 21K 黄金克价', subtitle: '一屏掌握黄金、白银、外汇与比特币的极速3D水晶看板' },
      { id: '02-egypt-sagha-gap', badge: '实时溢价与汇差监测', title: '本地市场金价 vs 国际公允金价实时对比', subtitle: '即时洞察本地金市与国际盎司折算价之间的差额' },
      { id: '03-live-chart-technical', badge: '实时图表与技术指标', title: '多资产交互式实时图表与技术分析', subtitle: '一键切换黄金、白银、比特币与外汇走势及关键支撑阻力位' },
      { id: '04-calculators-bullion-zakat', badge: '17款精准贵金属计算器', title: '金条重量、加工费与黄金投资计算器', subtitle: '快速核算任意克重、金条、金币与附加费用' },
      { id: '05-global-63-countries', badge: '全球行情 • 63+国家地区', title: '全球63+国家金价 + 白银、外汇与比特币', subtitle: '实时查询中东、欧美及亚洲多币种黄金克价' },
      { id: '06-live-portfolio-alerts', badge: '个人黄金持仓与价格提醒', title: '实时黄金资产组合与目标价格推送提醒', subtitle: '随时掌握个人黄金持仓总值与每日实时盈亏' },
    ],
  },
};

function validateLimits() {
  const errors = [];
  for (const [key, loc] of Object.entries(MULTILINGUAL_STORE_DATA)) {
    const check = (store, field, val, max) => {
      const len = [...String(val || '')].length;
      if (len === 0 || len > max) {
        errors.push(`${key}.${store}.${field}: length ${len} exceeds max ${max} ("${val}")`);
      }
    };
    check('apple', 'name', loc.apple.name, 30);
    check('apple', 'subtitle', loc.apple.subtitle, 30);
    check('apple', 'keywords', loc.apple.keywords, 100);
    check('apple', 'promo', loc.apple.promo, 170);
    check('google', 'title', loc.google.title, 30);
    check('google', 'shortDescription', loc.google.shortDescription, 80);
    check('huawei', 'appName', loc.huawei.appName, 64);
    check('huawei', 'briefIntroduction', loc.huawei.briefIntroduction, 80);
    check('all', 'fullDescription', loc.fullDescription, 4000);
  }
  if (errors.length > 0) {
    throw new Error('ASO LIMIT VALIDATION FAILED:\n' + errors.join('\n'));
  }
}

function writeOutputs() {
  validateLimits();
  fs.mkdirSync(metaRoot, { recursive: true });

  // 1. Master JSON
  fs.writeFileSync(
    path.join(storesDir, 'STORE_ASO_MULTILINGUAL.json'),
    JSON.stringify(
      {
        bundleId: 'com.goldpulselive.live',
        defaultLocale: 'ar',
        website: 'https://goldpulselive.com',
        privacyPolicyUrl: 'https://goldpulselive.com/privacy',
        termsUrl: 'https://goldpulselive.com/terms',
        accountDeletionUrl: 'https://goldpulselive.com/delete-account',
        supportEmail: 'support@goldpulselive.com',
        localeCount: Object.keys(MULTILINGUAL_STORE_DATA).length,
        locales: MULTILINGUAL_STORE_DATA,
      },
      null,
      2
    ),
    'utf-8'
  );

  // 2. Per-locale Fastlane/Store-ready .txt files + Human Summary Markdown
  let md = `# حزمة النشر والـ ASO متعددة اللغات (10 لغات) — نبض الذهب مباشر (\`com.goldpulselive.live\`)\n\n`;
  md += `> جميع النصوص أدناه مفحوصة برمجياً ومتوافقة 100% مع الحدود القصوى لـ **Apple App Store (30/30/100)** و**Google Play (30/80/4000)** و**Huawei AppGallery (64/80/8000)**.\n\n`;
  md += `| اللغة | Apple Name (≤30) | Apple Subtitle (≤30) | Google Play Short (≤80) | Huawei App Name (≤64) |\n`;
  md += `| :--- | :--- | :--- | :--- | :--- |\n`;

  for (const [key, loc] of Object.entries(MULTILINGUAL_STORE_DATA)) {
    const dir = path.join(metaRoot, key);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'google_title.txt'), loc.google.title, 'utf-8');
    fs.writeFileSync(path.join(dir, 'google_short_description.txt'), loc.google.shortDescription, 'utf-8');
    fs.writeFileSync(path.join(dir, 'apple_name.txt'), loc.apple.name, 'utf-8');
    fs.writeFileSync(path.join(dir, 'apple_subtitle.txt'), loc.apple.subtitle, 'utf-8');
    fs.writeFileSync(path.join(dir, 'apple_keywords.txt'), loc.apple.keywords, 'utf-8');
    fs.writeFileSync(path.join(dir, 'apple_promotional_text.txt'), loc.apple.promo, 'utf-8');
    fs.writeFileSync(path.join(dir, 'huawei_name.txt'), loc.huawei.appName, 'utf-8');
    fs.writeFileSync(path.join(dir, 'huawei_brief.txt'), loc.huawei.briefIntroduction, 'utf-8');
    fs.writeFileSync(path.join(dir, 'full_description.txt'), loc.fullDescription, 'utf-8');

    md += `| **${loc.langName}** (\`${key}\`) | ${loc.apple.name} *(${[...loc.apple.name].length}/30)* | ${loc.apple.subtitle} *(${[...loc.apple.subtitle].length}/30)* | ${loc.google.shortDescription} *(${[...loc.google.shortDescription].length}/80)* | ${loc.huawei.appName} *(${[...loc.huawei.appName].length}/64)* |\n`;
  }

  fs.writeFileSync(path.join(storesDir, 'STORE_ASO_MULTILINGUAL.md'), md, 'utf-8');
  console.log(`MULTILINGUAL_ASO_VALIDATED_OK locales=${Object.keys(MULTILINGUAL_STORE_DATA).length}`);
}

writeOutputs();
