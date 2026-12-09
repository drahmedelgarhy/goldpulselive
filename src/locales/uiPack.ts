import type { Language } from '../types';

/**
 * Complete 14-language pack for primary UI + SEO strings.
 * Languages: ar, en, fr, de, es, pt, it, tr, ru, zh, ja, ko, hi, id.
 * Consumed by services/i18n.ts (t) so primary UI never falls back awkwardly.
 */
export type LocalePack = Record<string, string>;

const ar: LocalePack = {
  navHome: "الرئيسية", navGold: "أسعار الذهب", navSilver: "أسعار الفضة", navCountries: "الدول", navCrypto: "العملات الرقمية",
  navSignals: "التوصيات والإشارات", navChartAnalyst: "محلل الشارت", navNews: "الأخبار", navTools: "الأدوات", navAcademy: "الأكاديمية",
  goldKarat: "عيار {k}", perGram: "للجرام", perOunce: "للأونصة", goldPound: "الجنيه الذهب", lastUpdated: "آخر تحديث",
  taxDisclaimer: "الأسعار غير شاملة الضريبة والدمغة.",
  selectCountry: "اختر الدولة", searchCountry: "ابحث عن دولة...", arabCountries: "الدول العربية", globalCountries: "دول العالم",
  cryptoHubTitle: "مركز العملات الرقمية", cryptoHubSubtitle: "أسعار مباشرة وتحليل لأهم العملات الرقمية", marketCap: "القيمة السوقية",
  volume24h: "حجم التداول 24س", change24h: "التغيّر 24س", circulatingSupply: "المعروض المتداول", allTimeHigh: "أعلى سعر تاريخي",
  allTimeLow: "أدنى سعر تاريخي", topGainers: "الأكثر ارتفاعاً", topLosers: "الأكثر انخفاضاً", coinNotFound: "العملة غير موجودة",
  signalStrongBuy: "شراء قوي", signalBuy: "شراء", signalWeakBuy: "شراء ضعيف", signalNeutral: "محايد", signalWeakSell: "بيع ضعيف",
  signalSell: "بيع", signalStrongSell: "بيع قوي", signalWait: "انتظار", signalTakeProfit: "جني أرباح",
  chartAnalystTitle: "محلل الشارت", chartAnalystUpload: "ارفع صورة الشارت للتحليل", chartAnalystNeedsConfirm: "يرجى تأكيد الرمز والإطار الزمني",
  notificationsTitle: "الإشعارات", notificationsEmpty: "لا توجد إشعارات جديدة", markAllRead: "تحديد الكل كمقروء",
  footerRights: "جميع الحقوق محفوظة © GoldPulse Live", footerDisclaimer: "المحتوى للأغراض المعلوماتية فقط وليس نصيحة استثمارية.",
  seoHomeTitle: "أسعار الذهب والفضة والعملات الرقمية لحظة بلحظة", seoHomeDesc: "أسعار الذهب والفضة المباشرة في الدول العربية والعالم، العملات الرقمية، توصيات التداول ومحلل الشارت.",
  seoCryptoTitle: "أسعار العملات الرقمية المباشرة", seoCryptoDesc: "تابع أسعار البيتكوين والإيثريوم وأهم العملات الرقمية مع القيمة السوقية وحجم التداول.",
  seoSignalsTitle: "توصيات التداول الآلية كل ساعة", seoSignalsDesc: "إشارات تداول تُحدَّث كل ساعة للذهب والفضة والعملات الرقمية بتسع حالات واضحة.",
  seoChartTitle: "محلل الشارت الذكي", seoChartDesc: "ارفع صورة الشارت واحصل على قراءة فنية للاتجاه والدعم والمقاومة.",
  meshTitle: "روابط ذات صلة", meshGoldCountries: "أسعار الذهب في الدول", meshTopCrypto: "أهم العملات الرقمية", meshTools: "الإشارات والتحليل",
};

const en: LocalePack = {
  navHome: "Home", navGold: "Gold Prices", navSilver: "Silver Prices", navCountries: "Countries", navCrypto: "Cryptocurrencies",
  navSignals: "Trading Signals", navChartAnalyst: "Chart Analyst", navNews: "News", navTools: "Tools", navAcademy: "Academy",
  goldKarat: "{k}K Gold", perGram: "per gram", perOunce: "per ounce", goldPound: "Gold Pound", lastUpdated: "Last updated",
  taxDisclaimer: "Prices exclude tax and hallmark (stamp) fees.",
  selectCountry: "Select country", searchCountry: "Search for a country...", arabCountries: "Arab countries", globalCountries: "Global countries",
  cryptoHubTitle: "Cryptocurrency Hub", cryptoHubSubtitle: "Live prices and analysis for the top cryptocurrencies", marketCap: "Market cap",
  volume24h: "24h volume", change24h: "24h change", circulatingSupply: "Circulating supply", allTimeHigh: "All-time high",
  allTimeLow: "All-time low", topGainers: "Top gainers", topLosers: "Top losers", coinNotFound: "Coin not found",
  signalStrongBuy: "Strong Buy", signalBuy: "Buy", signalWeakBuy: "Weak Buy", signalNeutral: "Neutral", signalWeakSell: "Weak Sell",
  signalSell: "Sell", signalStrongSell: "Strong Sell", signalWait: "Wait", signalTakeProfit: "Take Profit",
  chartAnalystTitle: "Chart Analyst", chartAnalystUpload: "Upload a chart image to analyze", chartAnalystNeedsConfirm: "Please confirm the symbol and timeframe",
  notificationsTitle: "Notifications", notificationsEmpty: "No new notifications", markAllRead: "Mark all as read",
  footerRights: "All rights reserved © GoldPulse Live", footerDisclaimer: "Content is for information only and is not investment advice.",
  seoHomeTitle: "Live Gold, Silver & Crypto Prices", seoHomeDesc: "Live gold and silver prices in Arab and global countries, cryptocurrencies, trading signals and a native chart analyst.",
  seoCryptoTitle: "Live Cryptocurrency Prices", seoCryptoDesc: "Track Bitcoin, Ethereum and top cryptocurrencies with market cap, volume and charts.",
  seoSignalsTitle: "Autonomous Hourly Trading Signals", seoSignalsDesc: "Hourly-updated signals for gold, silver and crypto with nine clear signal states.",
  seoChartTitle: "Smart Chart Analyst", seoChartDesc: "Upload a chart image and get a technical reading of trend, support and resistance.",
  meshTitle: "Related links", meshGoldCountries: "Gold prices by country", meshTopCrypto: "Top cryptocurrencies", meshTools: "Signals & analysis",
};

const fr: LocalePack = {
  navHome: "Accueil", navGold: "Prix de l'or", navSilver: "Prix de l'argent", navCountries: "Pays", navCrypto: "Cryptomonnaies",
  navSignals: "Signaux de trading", navChartAnalyst: "Analyste de graphiques", navNews: "Actualités", navTools: "Outils", navAcademy: "Académie",
  goldKarat: "Or {k} carats", perGram: "par gramme", perOunce: "par once", goldPound: "Livre d'or", lastUpdated: "Dernière mise à jour",
  taxDisclaimer: "Les prix n'incluent pas les taxes ni les frais de poinçon.",
  selectCountry: "Choisir un pays", searchCountry: "Rechercher un pays...", arabCountries: "Pays arabes", globalCountries: "Pays du monde",
  cryptoHubTitle: "Centre des cryptomonnaies", cryptoHubSubtitle: "Prix en direct et analyses des principales cryptomonnaies", marketCap: "Capitalisation",
  volume24h: "Volume 24 h", change24h: "Variation 24 h", circulatingSupply: "Offre en circulation", allTimeHigh: "Plus haut historique",
  allTimeLow: "Plus bas historique", topGainers: "Plus fortes hausses", topLosers: "Plus fortes baisses", coinNotFound: "Cryptomonnaie introuvable",
  signalStrongBuy: "Achat fort", signalBuy: "Achat", signalWeakBuy: "Achat faible", signalNeutral: "Neutre", signalWeakSell: "Vente faible",
  signalSell: "Vente", signalStrongSell: "Vente forte", signalWait: "Attendre", signalTakeProfit: "Prendre les bénéfices",
  chartAnalystTitle: "Analyste de graphiques", chartAnalystUpload: "Importez une image de graphique à analyser", chartAnalystNeedsConfirm: "Veuillez confirmer le symbole et l'unité de temps",
  notificationsTitle: "Notifications", notificationsEmpty: "Aucune nouvelle notification", markAllRead: "Tout marquer comme lu",
  footerRights: "Tous droits réservés © GoldPulse Live", footerDisclaimer: "Contenu à titre informatif uniquement, ne constitue pas un conseil en investissement.",
  seoHomeTitle: "Prix de l'or, de l'argent et des cryptos en direct", seoHomeDesc: "Prix de l'or et de l'argent en direct dans les pays arabes et dans le monde, cryptomonnaies, signaux de trading et analyste de graphiques.",
  seoCryptoTitle: "Prix des cryptomonnaies en direct", seoCryptoDesc: "Suivez Bitcoin, Ethereum et les principales cryptomonnaies : capitalisation, volume et graphiques.",
  seoSignalsTitle: "Signaux de trading autonomes toutes les heures", seoSignalsDesc: "Signaux mis à jour chaque heure pour l'or, l'argent et les cryptos avec neuf états clairs.",
  seoChartTitle: "Analyste de graphiques intelligent", seoChartDesc: "Importez un graphique et obtenez une lecture technique de la tendance, des supports et résistances.",
  meshTitle: "Liens associés", meshGoldCountries: "Prix de l'or par pays", meshTopCrypto: "Principales cryptomonnaies", meshTools: "Signaux et analyses",
};

const de: LocalePack = {
  navHome: "Startseite", navGold: "Goldpreise", navSilver: "Silberpreise", navCountries: "Länder", navCrypto: "Kryptowährungen",
  navSignals: "Handelssignale", navChartAnalyst: "Chart-Analyst", navNews: "Nachrichten", navTools: "Werkzeuge", navAcademy: "Akademie",
  goldKarat: "{k}-Karat-Gold", perGram: "pro Gramm", perOunce: "pro Unze", goldPound: "Goldpfund", lastUpdated: "Zuletzt aktualisiert",
  taxDisclaimer: "Die Preise verstehen sich ohne Steuern und Punzierungsgebühren.",
  selectCountry: "Land auswählen", searchCountry: "Land suchen...", arabCountries: "Arabische Länder", globalCountries: "Länder weltweit",
  cryptoHubTitle: "Krypto-Zentrum", cryptoHubSubtitle: "Live-Kurse und Analysen der wichtigsten Kryptowährungen", marketCap: "Marktkapitalisierung",
  volume24h: "24-Std.-Volumen", change24h: "Änderung 24 Std.", circulatingSupply: "Umlaufmenge", allTimeHigh: "Allzeithoch",
  allTimeLow: "Allzeittief", topGainers: "Top-Gewinner", topLosers: "Top-Verlierer", coinNotFound: "Coin nicht gefunden",
  signalStrongBuy: "Starker Kauf", signalBuy: "Kaufen", signalWeakBuy: "Schwacher Kauf", signalNeutral: "Neutral", signalWeakSell: "Schwacher Verkauf",
  signalSell: "Verkaufen", signalStrongSell: "Starker Verkauf", signalWait: "Abwarten", signalTakeProfit: "Gewinne mitnehmen",
  chartAnalystTitle: "Chart-Analyst", chartAnalystUpload: "Chart-Bild zur Analyse hochladen", chartAnalystNeedsConfirm: "Bitte Symbol und Zeitrahmen bestätigen",
  notificationsTitle: "Benachrichtigungen", notificationsEmpty: "Keine neuen Benachrichtigungen", markAllRead: "Alle als gelesen markieren",
  footerRights: "Alle Rechte vorbehalten © GoldPulse Live", footerDisclaimer: "Inhalte dienen nur der Information und sind keine Anlageberatung.",
  seoHomeTitle: "Live-Preise für Gold, Silber und Krypto", seoHomeDesc: "Aktuelle Gold- und Silberpreise in arabischen und weiteren Ländern, Kryptowährungen, Handelssignale und Chart-Analyst.",
  seoCryptoTitle: "Live-Kurse der Kryptowährungen", seoCryptoDesc: "Verfolgen Sie Bitcoin, Ethereum und weitere Kryptowährungen mit Marktkapitalisierung, Volumen und Charts.",
  seoSignalsTitle: "Autonome stündliche Handelssignale", seoSignalsDesc: "Stündlich aktualisierte Signale für Gold, Silber und Krypto mit neun klaren Zuständen.",
  seoChartTitle: "Intelligenter Chart-Analyst", seoChartDesc: "Laden Sie ein Chart-Bild hoch und erhalten Sie eine technische Einschätzung zu Trend, Unterstützung und Widerstand.",
  meshTitle: "Verwandte Links", meshGoldCountries: "Goldpreise nach Land", meshTopCrypto: "Wichtigste Kryptowährungen", meshTools: "Signale und Analysen",
};

const es: LocalePack = {
  navHome: "Inicio", navGold: "Precio del oro", navSilver: "Precio de la plata", navCountries: "Países", navCrypto: "Criptomonedas",
  navSignals: "Señales de trading", navChartAnalyst: "Analista de gráficos", navNews: "Noticias", navTools: "Herramientas", navAcademy: "Academia",
  goldKarat: "Oro de {k} quilates", perGram: "por gramo", perOunce: "por onza", goldPound: "Libra de oro", lastUpdated: "Última actualización",
  taxDisclaimer: "Los precios no incluyen impuestos ni tasas de contraste.",
  selectCountry: "Seleccionar país", searchCountry: "Buscar un país...", arabCountries: "Países árabes", globalCountries: "Países del mundo",
  cryptoHubTitle: "Centro de criptomonedas", cryptoHubSubtitle: "Precios en vivo y análisis de las principales criptomonedas", marketCap: "Capitalización",
  volume24h: "Volumen 24 h", change24h: "Cambio 24 h", circulatingSupply: "Suministro circulante", allTimeHigh: "Máximo histórico",
  allTimeLow: "Mínimo histórico", topGainers: "Mayores subidas", topLosers: "Mayores bajadas", coinNotFound: "Moneda no encontrada",
  signalStrongBuy: "Compra fuerte", signalBuy: "Compra", signalWeakBuy: "Compra débil", signalNeutral: "Neutral", signalWeakSell: "Venta débil",
  signalSell: "Venta", signalStrongSell: "Venta fuerte", signalWait: "Esperar", signalTakeProfit: "Tomar ganancias",
  chartAnalystTitle: "Analista de gráficos", chartAnalystUpload: "Sube una imagen del gráfico para analizar", chartAnalystNeedsConfirm: "Confirma el símbolo y el marco temporal",
  notificationsTitle: "Notificaciones", notificationsEmpty: "No hay notificaciones nuevas", markAllRead: "Marcar todo como leído",
  footerRights: "Todos los derechos reservados © GoldPulse Live", footerDisclaimer: "El contenido es solo informativo y no constituye asesoramiento de inversión.",
  seoHomeTitle: "Precios del oro, la plata y las criptomonedas en vivo", seoHomeDesc: "Precios en vivo del oro y la plata en países árabes y del mundo, criptomonedas, señales de trading y analista de gráficos.",
  seoCryptoTitle: "Precios de criptomonedas en vivo", seoCryptoDesc: "Sigue Bitcoin, Ethereum y las principales criptomonedas con capitalización, volumen y gráficos.",
  seoSignalsTitle: "Señales de trading autónomas cada hora", seoSignalsDesc: "Señales actualizadas cada hora para oro, plata y cripto con nueve estados claros.",
  seoChartTitle: "Analista de gráficos inteligente", seoChartDesc: "Sube un gráfico y obtén una lectura técnica de tendencia, soportes y resistencias.",
  meshTitle: "Enlaces relacionados", meshGoldCountries: "Precio del oro por país", meshTopCrypto: "Principales criptomonedas", meshTools: "Señales y análisis",
};

const pt: LocalePack = {
  navHome: "Início", navGold: "Preço do ouro", navSilver: "Preço da prata", navCountries: "Países", navCrypto: "Criptomoedas",
  navSignals: "Sinais de trading", navChartAnalyst: "Analista de gráficos", navNews: "Notícias", navTools: "Ferramentas", navAcademy: "Academia",
  goldKarat: "Ouro {k} quilates", perGram: "por grama", perOunce: "por onça", goldPound: "Libra de ouro", lastUpdated: "Última atualização",
  taxDisclaimer: "Os preços não incluem impostos nem taxas de contraste.",
  selectCountry: "Selecionar país", searchCountry: "Pesquisar um país...", arabCountries: "Países árabes", globalCountries: "Países do mundo",
  cryptoHubTitle: "Central de criptomoedas", cryptoHubSubtitle: "Preços ao vivo e análises das principais criptomoedas", marketCap: "Capitalização de mercado",
  volume24h: "Volume 24h", change24h: "Variação 24h", circulatingSupply: "Oferta circulante", allTimeHigh: "Máxima histórica",
  allTimeLow: "Mínima histórica", topGainers: "Maiores altas", topLosers: "Maiores quedas", coinNotFound: "Moeda não encontrada",
  signalStrongBuy: "Compra forte", signalBuy: "Compra", signalWeakBuy: "Compra fraca", signalNeutral: "Neutro", signalWeakSell: "Venda fraca",
  signalSell: "Venda", signalStrongSell: "Venda forte", signalWait: "Aguardar", signalTakeProfit: "Realizar lucro",
  chartAnalystTitle: "Analista de gráficos", chartAnalystUpload: "Envie uma imagem do gráfico para analisar", chartAnalystNeedsConfirm: "Confirme o símbolo e o intervalo de tempo",
  notificationsTitle: "Notificações", notificationsEmpty: "Nenhuma notificação nova", markAllRead: "Marcar tudo como lido",
  footerRights: "Todos os direitos reservados © GoldPulse Live", footerDisclaimer: "O conteúdo é apenas informativo e não constitui aconselhamento de investimento.",
  seoHomeTitle: "Preços de ouro, prata e criptomoedas ao vivo", seoHomeDesc: "Preços ao vivo do ouro e da prata em países árabes e do mundo, criptomoedas, sinais de trading e analista de gráficos.",
  seoCryptoTitle: "Preços de criptomoedas ao vivo", seoCryptoDesc: "Acompanhe Bitcoin, Ethereum e as principais criptomoedas com capitalização, volume e gráficos.",
  seoSignalsTitle: "Sinais de trading autônomos a cada hora", seoSignalsDesc: "Sinais atualizados a cada hora para ouro, prata e cripto com nove estados claros.",
  seoChartTitle: "Analista de gráficos inteligente", seoChartDesc: "Envie um gráfico e receba uma leitura técnica de tendência, suportes e resistências.",
  meshTitle: "Links relacionados", meshGoldCountries: "Preço do ouro por país", meshTopCrypto: "Principais criptomoedas", meshTools: "Sinais e análises",
};

const it: LocalePack = {
  navHome: "Home", navGold: "Prezzo dell'oro", navSilver: "Prezzo dell'argento", navCountries: "Paesi", navCrypto: "Criptovalute",
  navSignals: "Segnali di trading", navChartAnalyst: "Analista di grafici", navNews: "Notizie", navTools: "Strumenti", navAcademy: "Accademia",
  goldKarat: "Oro {k} carati", perGram: "al grammo", perOunce: "all'oncia", goldPound: "Sterlina d'oro", lastUpdated: "Ultimo aggiornamento",
  taxDisclaimer: "I prezzi non includono tasse e costi di punzonatura.",
  selectCountry: "Seleziona il paese", searchCountry: "Cerca un paese...", arabCountries: "Paesi arabi", globalCountries: "Paesi del mondo",
  cryptoHubTitle: "Centro criptovalute", cryptoHubSubtitle: "Prezzi in tempo reale e analisi delle principali criptovalute", marketCap: "Capitalizzazione",
  volume24h: "Volume 24h", change24h: "Variazione 24h", circulatingSupply: "Offerta circolante", allTimeHigh: "Massimo storico",
  allTimeLow: "Minimo storico", topGainers: "Maggiori rialzi", topLosers: "Maggiori ribassi", coinNotFound: "Moneta non trovata",
  signalStrongBuy: "Acquisto forte", signalBuy: "Acquisto", signalWeakBuy: "Acquisto debole", signalNeutral: "Neutrale", signalWeakSell: "Vendita debole",
  signalSell: "Vendita", signalStrongSell: "Vendita forte", signalWait: "Attendere", signalTakeProfit: "Incassare profitto",
  chartAnalystTitle: "Analista di grafici", chartAnalystUpload: "Carica l'immagine del grafico da analizzare", chartAnalystNeedsConfirm: "Conferma simbolo e timeframe",
  notificationsTitle: "Notifiche", notificationsEmpty: "Nessuna nuova notifica", markAllRead: "Segna tutto come letto",
  footerRights: "Tutti i diritti riservati © GoldPulse Live", footerDisclaimer: "I contenuti sono solo informativi e non costituiscono consulenza finanziaria.",
  seoHomeTitle: "Prezzi di oro, argento e cripto in tempo reale", seoHomeDesc: "Prezzi in tempo reale di oro e argento nei paesi arabi e nel mondo, criptovalute, segnali di trading e analista di grafici.",
  seoCryptoTitle: "Prezzi delle criptovalute in tempo reale", seoCryptoDesc: "Segui Bitcoin, Ethereum e le principali criptovalute con capitalizzazione, volumi e grafici.",
  seoSignalsTitle: "Segnali di trading autonomi ogni ora", seoSignalsDesc: "Segnali aggiornati ogni ora per oro, argento e cripto con nove stati chiari.",
  seoChartTitle: "Analista di grafici intelligente", seoChartDesc: "Carica un grafico e ottieni una lettura tecnica di trend, supporti e resistenze.",
  meshTitle: "Link correlati", meshGoldCountries: "Prezzo dell'oro per paese", meshTopCrypto: "Principali criptovalute", meshTools: "Segnali e analisi",
};

const tr: LocalePack = {
  navHome: "Ana Sayfa", navGold: "Altın Fiyatları", navSilver: "Gümüş Fiyatları", navCountries: "Ülkeler", navCrypto: "Kripto Paralar",
  navSignals: "Alım Satım Sinyalleri", navChartAnalyst: "Grafik Analisti", navNews: "Haberler", navTools: "Araçlar", navAcademy: "Akademi",
  goldKarat: "{k} Ayar Altın", perGram: "gram başına", perOunce: "ons başına", goldPound: "Altın Lirası", lastUpdated: "Son güncelleme",
  taxDisclaimer: "Fiyatlara vergi ve damga ücretleri dahil değildir.",
  selectCountry: "Ülke seçin", searchCountry: "Ülke ara...", arabCountries: "Arap ülkeleri", globalCountries: "Dünya ülkeleri",
  cryptoHubTitle: "Kripto Para Merkezi", cryptoHubSubtitle: "Önde gelen kripto paraların canlı fiyatları ve analizleri", marketCap: "Piyasa değeri",
  volume24h: "24 sa hacim", change24h: "24 sa değişim", circulatingSupply: "Dolaşımdaki arz", allTimeHigh: "Tüm zamanların zirvesi",
  allTimeLow: "Tüm zamanların dibi", topGainers: "En çok yükselenler", topLosers: "En çok düşenler", coinNotFound: "Coin bulunamadı",
  signalStrongBuy: "Güçlü Al", signalBuy: "Al", signalWeakBuy: "Zayıf Al", signalNeutral: "Nötr", signalWeakSell: "Zayıf Sat",
  signalSell: "Sat", signalStrongSell: "Güçlü Sat", signalWait: "Bekle", signalTakeProfit: "Kâr Al",
  chartAnalystTitle: "Grafik Analisti", chartAnalystUpload: "Analiz için grafik görseli yükleyin", chartAnalystNeedsConfirm: "Lütfen sembolü ve zaman dilimini onaylayın",
  notificationsTitle: "Bildirimler", notificationsEmpty: "Yeni bildirim yok", markAllRead: "Tümünü okundu işaretle",
  footerRights: "Tüm hakları saklıdır © GoldPulse Live", footerDisclaimer: "İçerik yalnızca bilgilendirme amaçlıdır, yatırım tavsiyesi değildir.",
  seoHomeTitle: "Canlı Altın, Gümüş ve Kripto Fiyatları", seoHomeDesc: "Arap ülkelerinde ve dünyada canlı altın ve gümüş fiyatları, kripto paralar, alım satım sinyalleri ve grafik analisti.",
  seoCryptoTitle: "Canlı Kripto Para Fiyatları", seoCryptoDesc: "Bitcoin, Ethereum ve önde gelen kripto paraları piyasa değeri, hacim ve grafiklerle takip edin.",
  seoSignalsTitle: "Saatlik Otonom Alım Satım Sinyalleri", seoSignalsDesc: "Altın, gümüş ve kripto için dokuz net durumla saatlik güncellenen sinyaller.",
  seoChartTitle: "Akıllı Grafik Analisti", seoChartDesc: "Grafik görseli yükleyin; trend, destek ve direnç için teknik okuma alın.",
  meshTitle: "İlgili bağlantılar", meshGoldCountries: "Ülkelere göre altın fiyatları", meshTopCrypto: "Önde gelen kripto paralar", meshTools: "Sinyaller ve analiz",
};

const ru: LocalePack = {
  navHome: "Главная", navGold: "Цены на золото", navSilver: "Цены на серебро", navCountries: "Страны", navCrypto: "Криптовалюты",
  navSignals: "Торговые сигналы", navChartAnalyst: "Анализатор графиков", navNews: "Новости", navTools: "Инструменты", navAcademy: "Академия",
  goldKarat: "Золото {k} карат", perGram: "за грамм", perOunce: "за унцию", goldPound: "Золотой фунт", lastUpdated: "Последнее обновление",
  taxDisclaimer: "Цены не включают налоги и сборы за клеймение.",
  selectCountry: "Выберите страну", searchCountry: "Поиск страны...", arabCountries: "Арабские страны", globalCountries: "Страны мира",
  cryptoHubTitle: "Центр криптовалют", cryptoHubSubtitle: "Актуальные цены и аналитика ведущих криптовалют", marketCap: "Рыночная капитализация",
  volume24h: "Объём за 24 ч", change24h: "Изменение за 24 ч", circulatingSupply: "Предложение в обращении", allTimeHigh: "Исторический максимум",
  allTimeLow: "Исторический минимум", topGainers: "Лидеры роста", topLosers: "Лидеры падения", coinNotFound: "Монета не найдена",
  signalStrongBuy: "Сильная покупка", signalBuy: "Покупка", signalWeakBuy: "Слабая покупка", signalNeutral: "Нейтрально", signalWeakSell: "Слабая продажа",
  signalSell: "Продажа", signalStrongSell: "Сильная продажа", signalWait: "Ожидание", signalTakeProfit: "Фиксация прибыли",
  chartAnalystTitle: "Анализатор графиков", chartAnalystUpload: "Загрузите изображение графика для анализа", chartAnalystNeedsConfirm: "Подтвердите тикер и таймфрейм",
  notificationsTitle: "Уведомления", notificationsEmpty: "Новых уведомлений нет", markAllRead: "Отметить все как прочитанные",
  footerRights: "Все права защищены © GoldPulse Live", footerDisclaimer: "Материалы носят информационный характер и не являются инвестиционной рекомендацией.",
  seoHomeTitle: "Цены на золото, серебро и криптовалюты онлайн", seoHomeDesc: "Актуальные цены на золото и серебро в арабских странах и мире, криптовалюты, торговые сигналы и анализатор графиков.",
  seoCryptoTitle: "Курсы криптовалют онлайн", seoCryptoDesc: "Следите за Bitcoin, Ethereum и другими криптовалютами: капитализация, объём и графики.",
  seoSignalsTitle: "Автономные торговые сигналы каждый час", seoSignalsDesc: "Сигналы по золоту, серебру и криптовалютам с обновлением каждый час и девятью чёткими состояниями.",
  seoChartTitle: "Умный анализатор графиков", seoChartDesc: "Загрузите изображение графика и получите технический разбор тренда, поддержки и сопротивления.",
  meshTitle: "Похожие ссылки", meshGoldCountries: "Цены на золото по странам", meshTopCrypto: "Ведущие криптовалюты", meshTools: "Сигналы и аналитика",
};

const zh: LocalePack = {
  navHome: "首页", navGold: "黄金价格", navSilver: "白银价格", navCountries: "国家", navCrypto: "加密货币",
  navSignals: "交易信号", navChartAnalyst: "图表分析师", navNews: "新闻", navTools: "工具", navAcademy: "学院",
  goldKarat: "{k}K 黄金", perGram: "每克", perOunce: "每盎司", goldPound: "金镑", lastUpdated: "最后更新",
  taxDisclaimer: "价格不含税费及检验印记费。",
  selectCountry: "选择国家", searchCountry: "搜索国家...", arabCountries: "阿拉伯国家", globalCountries: "全球国家",
  cryptoHubTitle: "加密货币中心", cryptoHubSubtitle: "主流加密货币实时价格与分析", marketCap: "市值",
  volume24h: "24小时成交量", change24h: "24小时涨跌", circulatingSupply: "流通量", allTimeHigh: "历史最高价",
  allTimeLow: "历史最低价", topGainers: "涨幅榜", topLosers: "跌幅榜", coinNotFound: "未找到该币种",
  signalStrongBuy: "强烈买入", signalBuy: "买入", signalWeakBuy: "弱买入", signalNeutral: "中性", signalWeakSell: "弱卖出",
  signalSell: "卖出", signalStrongSell: "强烈卖出", signalWait: "观望", signalTakeProfit: "止盈",
  chartAnalystTitle: "图表分析师", chartAnalystUpload: "上传图表图片进行分析", chartAnalystNeedsConfirm: "请确认交易品种和时间周期",
  notificationsTitle: "通知", notificationsEmpty: "暂无新通知", markAllRead: "全部标为已读",
  footerRights: "版权所有 © GoldPulse Live", footerDisclaimer: "内容仅供参考，不构成投资建议。",
  seoHomeTitle: "黄金、白银与加密货币实时价格", seoHomeDesc: "阿拉伯国家及全球黄金白银实时价格、加密货币、交易信号和原生图表分析师。",
  seoCryptoTitle: "加密货币实时价格", seoCryptoDesc: "追踪比特币、以太坊等主流加密货币的市值、成交量与走势图。",
  seoSignalsTitle: "每小时自动交易信号", seoSignalsDesc: "黄金、白银与加密货币每小时更新的信号，包含九种清晰状态。",
  seoChartTitle: "智能图表分析师", seoChartDesc: "上传图表图片，获取趋势、支撑与阻力的技术解读。",
  meshTitle: "相关链接", meshGoldCountries: "各国黄金价格", meshTopCrypto: "主流加密货币", meshTools: "信号与分析",
};

const ja: LocalePack = {
  navHome: "ホーム", navGold: "金価格", navSilver: "銀価格", navCountries: "国別", navCrypto: "暗号資産",
  navSignals: "取引シグナル", navChartAnalyst: "チャートアナリスト", navNews: "ニュース", navTools: "ツール", navAcademy: "アカデミー",
  goldKarat: "{k}金", perGram: "1グラムあたり", perOunce: "1オンスあたり", goldPound: "ゴールドポンド", lastUpdated: "最終更新",
  taxDisclaimer: "価格には税金および刻印手数料は含まれていません。",
  selectCountry: "国を選択", searchCountry: "国を検索...", arabCountries: "アラブ諸国", globalCountries: "世界の国々",
  cryptoHubTitle: "暗号資産ハブ", cryptoHubSubtitle: "主要暗号資産のリアルタイム価格と分析", marketCap: "時価総額",
  volume24h: "24時間出来高", change24h: "24時間変動率", circulatingSupply: "流通供給量", allTimeHigh: "史上最高値",
  allTimeLow: "史上最安値", topGainers: "値上がり上位", topLosers: "値下がり上位", coinNotFound: "コインが見つかりません",
  signalStrongBuy: "強い買い", signalBuy: "買い", signalWeakBuy: "弱い買い", signalNeutral: "中立", signalWeakSell: "弱い売り",
  signalSell: "売り", signalStrongSell: "強い売り", signalWait: "様子見", signalTakeProfit: "利益確定",
  chartAnalystTitle: "チャートアナリスト", chartAnalystUpload: "分析するチャート画像をアップロード", chartAnalystNeedsConfirm: "銘柄と時間足を確認してください",
  notificationsTitle: "通知", notificationsEmpty: "新しい通知はありません", markAllRead: "すべて既読にする",
  footerRights: "無断転載を禁じます © GoldPulse Live", footerDisclaimer: "掲載内容は情報提供のみを目的としており、投資助言ではありません。",
  seoHomeTitle: "金・銀・暗号資産のリアルタイム価格", seoHomeDesc: "アラブ諸国と世界の金・銀のリアルタイム価格、暗号資産、取引シグナル、チャートアナリスト。",
  seoCryptoTitle: "暗号資産のリアルタイム価格", seoCryptoDesc: "ビットコイン、イーサリアムなど主要暗号資産の時価総額・出来高・チャートを確認。",
  seoSignalsTitle: "毎時の自動取引シグナル", seoSignalsDesc: "金・銀・暗号資産の毎時更新シグナル。9つの明確な状態で表示します。",
  seoChartTitle: "スマートチャートアナリスト", seoChartDesc: "チャート画像をアップロードして、トレンド・サポート・レジスタンスのテクニカル分析を取得。",
  meshTitle: "関連リンク", meshGoldCountries: "国別の金価格", meshTopCrypto: "主要暗号資産", meshTools: "シグナルと分析",
};

const ko: LocalePack = {
  navHome: "홈", navGold: "금 시세", navSilver: "은 시세", navCountries: "국가", navCrypto: "암호화폐",
  navSignals: "트레이딩 시그널", navChartAnalyst: "차트 분석가", navNews: "뉴스", navTools: "도구", navAcademy: "아카데미",
  goldKarat: "{k}K 금", perGram: "그램당", perOunce: "온스당", goldPound: "골드 파운드", lastUpdated: "최종 업데이트",
  taxDisclaimer: "가격에는 세금과 각인(검인) 수수료가 포함되어 있지 않습니다.",
  selectCountry: "국가 선택", searchCountry: "국가 검색...", arabCountries: "아랍 국가", globalCountries: "전 세계 국가",
  cryptoHubTitle: "암호화폐 허브", cryptoHubSubtitle: "주요 암호화폐 실시간 시세와 분석", marketCap: "시가총액",
  volume24h: "24시간 거래량", change24h: "24시간 변동", circulatingSupply: "유통 공급량", allTimeHigh: "역대 최고가",
  allTimeLow: "역대 최저가", topGainers: "상승률 상위", topLosers: "하락률 상위", coinNotFound: "코인을 찾을 수 없습니다",
  signalStrongBuy: "강력 매수", signalBuy: "매수", signalWeakBuy: "약한 매수", signalNeutral: "중립", signalWeakSell: "약한 매도",
  signalSell: "매도", signalStrongSell: "강력 매도", signalWait: "관망", signalTakeProfit: "이익 실현",
  chartAnalystTitle: "차트 분석가", chartAnalystUpload: "분석할 차트 이미지를 업로드하세요", chartAnalystNeedsConfirm: "종목과 시간 프레임을 확인해 주세요",
  notificationsTitle: "알림", notificationsEmpty: "새 알림이 없습니다", markAllRead: "모두 읽음으로 표시",
  footerRights: "모든 권리 보유 © GoldPulse Live", footerDisclaimer: "콘텐츠는 정보 제공용이며 투자 조언이 아닙니다.",
  seoHomeTitle: "금·은·암호화폐 실시간 시세", seoHomeDesc: "아랍 및 전 세계 금·은 실시간 시세, 암호화폐, 트레이딩 시그널, 차트 분석가.",
  seoCryptoTitle: "암호화폐 실시간 시세", seoCryptoDesc: "비트코인, 이더리움 등 주요 암호화폐의 시가총액, 거래량, 차트를 확인하세요.",
  seoSignalsTitle: "매시간 자동 트레이딩 시그널", seoSignalsDesc: "금, 은, 암호화폐에 대한 매시간 업데이트되는 시그널을 아홉 가지 명확한 상태로 제공합니다.",
  seoChartTitle: "스마트 차트 분석가", seoChartDesc: "차트 이미지를 업로드하여 추세, 지지선, 저항선에 대한 기술적 분석을 받아보세요.",
  meshTitle: "관련 링크", meshGoldCountries: "국가별 금 시세", meshTopCrypto: "주요 암호화폐", meshTools: "시그널 및 분석",
};

const hi: LocalePack = {
  navHome: "होम", navGold: "सोने की कीमतें", navSilver: "चांदी की कीमतें", navCountries: "देश", navCrypto: "क्रिप्टोकरेंसी",
  navSignals: "ट्रेडिंग सिग्नल", navChartAnalyst: "चार्ट विश्लेषक", navNews: "समाचार", navTools: "टूल्स", navAcademy: "अकादमी",
  goldKarat: "{k} कैरेट सोना", perGram: "प्रति ग्राम", perOunce: "प्रति औंस", goldPound: "गोल्ड पाउंड", lastUpdated: "अंतिम अपडेट",
  taxDisclaimer: "कीमतों में कर और हॉलमार्क (मुहर) शुल्क शामिल नहीं हैं।",
  selectCountry: "देश चुनें", searchCountry: "देश खोजें...", arabCountries: "अरब देश", globalCountries: "दुनिया के देश",
  cryptoHubTitle: "क्रिप्टोकरेंसी हब", cryptoHubSubtitle: "प्रमुख क्रिप्टोकरेंसी की लाइव कीमतें और विश्लेषण", marketCap: "मार्केट कैप",
  volume24h: "24 घंटे का वॉल्यूम", change24h: "24 घंटे में बदलाव", circulatingSupply: "प्रचलित आपूर्ति", allTimeHigh: "सर्वकालिक उच्चतम",
  allTimeLow: "सर्वकालिक न्यूनतम", topGainers: "सबसे ज़्यादा बढ़त", topLosers: "सबसे ज़्यादा गिरावट", coinNotFound: "कॉइन नहीं मिला",
  signalStrongBuy: "मज़बूत खरीद", signalBuy: "खरीदें", signalWeakBuy: "कमज़ोर खरीद", signalNeutral: "तटस्थ", signalWeakSell: "कमज़ोर बिक्री",
  signalSell: "बेचें", signalStrongSell: "मज़बूत बिक्री", signalWait: "प्रतीक्षा करें", signalTakeProfit: "मुनाफ़ा बुक करें",
  chartAnalystTitle: "चार्ट विश्लेषक", chartAnalystUpload: "विश्लेषण के लिए चार्ट की तस्वीर अपलोड करें", chartAnalystNeedsConfirm: "कृपया सिंबल और टाइमफ़्रेम की पुष्टि करें",
  notificationsTitle: "सूचनाएँ", notificationsEmpty: "कोई नई सूचना नहीं", markAllRead: "सभी को पढ़ा हुआ चिह्नित करें",
  footerRights: "सर्वाधिकार सुरक्षित © GoldPulse Live", footerDisclaimer: "सामग्री केवल जानकारी के लिए है, निवेश सलाह नहीं।",
  seoHomeTitle: "सोना, चांदी और क्रिप्टो की लाइव कीमतें", seoHomeDesc: "अरब और वैश्विक देशों में सोने-चांदी की लाइव कीमतें, क्रिप्टोकरेंसी, ट्रेडिंग सिग्नल और चार्ट विश्लेषक।",
  seoCryptoTitle: "क्रिप्टोकरेंसी की लाइव कीमतें", seoCryptoDesc: "बिटकॉइन, एथेरियम और प्रमुख क्रिप्टोकरेंसी को मार्केट कैप, वॉल्यूम और चार्ट के साथ ट्रैक करें।",
  seoSignalsTitle: "हर घंटे स्वचालित ट्रेडिंग सिग्नल", seoSignalsDesc: "सोना, चांदी और क्रिप्टो के लिए हर घंटे अपडेट होने वाले सिग्नल, नौ स्पष्ट स्थितियों के साथ।",
  seoChartTitle: "स्मार्ट चार्ट विश्लेषक", seoChartDesc: "चार्ट की तस्वीर अपलोड करें और ट्रेंड, सपोर्ट व रेज़िस्टेंस का तकनीकी विश्लेषण पाएँ।",
  meshTitle: "संबंधित लिंक", meshGoldCountries: "देशवार सोने की कीमतें", meshTopCrypto: "प्रमुख क्रिप्टोकरेंसी", meshTools: "सिग्नल और विश्लेषण",
};

const id: LocalePack = {
  navHome: "Beranda", navGold: "Harga Emas", navSilver: "Harga Perak", navCountries: "Negara", navCrypto: "Kripto",
  navSignals: "Sinyal Trading", navChartAnalyst: "Analis Grafik", navNews: "Berita", navTools: "Alat", navAcademy: "Akademi",
  goldKarat: "Emas {k} karat", perGram: "per gram", perOunce: "per ons", goldPound: "Pound Emas", lastUpdated: "Terakhir diperbarui",
  taxDisclaimer: "Harga belum termasuk pajak dan biaya cap (hallmark).",
  selectCountry: "Pilih negara", searchCountry: "Cari negara...", arabCountries: "Negara Arab", globalCountries: "Negara dunia",
  cryptoHubTitle: "Pusat Kripto", cryptoHubSubtitle: "Harga langsung dan analisis kripto teratas", marketCap: "Kapitalisasi pasar",
  volume24h: "Volume 24 jam", change24h: "Perubahan 24 jam", circulatingSupply: "Pasokan beredar", allTimeHigh: "Harga tertinggi sepanjang masa",
  allTimeLow: "Harga terendah sepanjang masa", topGainers: "Kenaikan teratas", topLosers: "Penurunan teratas", coinNotFound: "Koin tidak ditemukan",
  signalStrongBuy: "Beli Kuat", signalBuy: "Beli", signalWeakBuy: "Beli Lemah", signalNeutral: "Netral", signalWeakSell: "Jual Lemah",
  signalSell: "Jual", signalStrongSell: "Jual Kuat", signalWait: "Tunggu", signalTakeProfit: "Ambil Untung",
  chartAnalystTitle: "Analis Grafik", chartAnalystUpload: "Unggah gambar grafik untuk dianalisis", chartAnalystNeedsConfirm: "Harap konfirmasi simbol dan kerangka waktu",
  notificationsTitle: "Notifikasi", notificationsEmpty: "Tidak ada notifikasi baru", markAllRead: "Tandai semua dibaca",
  footerRights: "Hak cipta dilindungi © GoldPulse Live", footerDisclaimer: "Konten hanya untuk informasi dan bukan saran investasi.",
  seoHomeTitle: "Harga Emas, Perak & Kripto Langsung", seoHomeDesc: "Harga emas dan perak langsung di negara Arab dan dunia, kripto, sinyal trading, dan analis grafik.",
  seoCryptoTitle: "Harga Kripto Langsung", seoCryptoDesc: "Pantau Bitcoin, Ethereum, dan kripto teratas dengan kapitalisasi pasar, volume, dan grafik.",
  seoSignalsTitle: "Sinyal Trading Otonom Setiap Jam", seoSignalsDesc: "Sinyal yang diperbarui setiap jam untuk emas, perak, dan kripto dengan sembilan status yang jelas.",
  seoChartTitle: "Analis Grafik Cerdas", seoChartDesc: "Unggah gambar grafik dan dapatkan pembacaan teknikal tren, support, dan resistance.",
  meshTitle: "Tautan terkait", meshGoldCountries: "Harga emas per negara", meshTopCrypto: "Kripto teratas", meshTools: "Sinyal & analisis",
};

export const UI_PACK: Record<Language, LocalePack> = {
  ar, en, fr, de, es, pt, it, tr, ru, zh, ja, ko, hi, id,
} as Record<Language, LocalePack>;

/** Resolve a key in the pack with lang -> en -> ar fallback. */
export function packLookup(key: string, lang: Language): string | undefined {
  return UI_PACK[lang]?.[key] ?? UI_PACK.en[key] ?? UI_PACK.ar[key];
}

/** Flat dictionary shaped like `translations` for merge/inspection. */
export function packHasKey(key: string): boolean {
  return key in UI_PACK.en;
}
