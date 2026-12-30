export interface AppLandingFaq {
  q: string;
  a: string;
}

export function getAppLandingFaqs(isEn: boolean): AppLandingFaq[] {
  if (isEn) {
    return [
      {
        q: 'How do I download the official GoldPulse Live app on Android?',
        a: 'Install the official free GoldPulse Live Android app directly from Google Play at https://play.google.com/store/apps/details?id=com.goldpulselive.live (package ID: com.goldpulselive.live).',
      },
      {
        q: 'How can I install GoldPulse Live on Windows Desktop (Chrome or Edge)?',
        a: 'Open https://goldpulselive.com/app on Google Chrome or Microsoft Edge on Windows, click the "Install Application" button or the install icon in the browser address bar, and launch GoldPulse Live as a standalone desktop window with Start Menu shortcut.',
      },
      {
        q: 'How do I download the official GoldPulse Live app on iPhone or iPad (iOS / iPadOS)?',
        a: 'Download the official free Gold Pulse Live iOS app directly from the Apple App Store at https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095 — featuring live Home Screen Widgets, Face ID Gold Portfolio protection, and instant push price alerts.',
      },
      {
        q: 'Which gold, forex, and market tools are included in GoldPulse Live?',
        a: 'GoldPulse Live provides live 24K, 22K, 21K, 18K, 14K, 12K, and 9K gold prices across 64 markets (including Egypt, Saudi Arabia, UAE, Germany, and Europe), live Silver, Forex & Bitcoin rates, Egypt Fair Price Gap analytics, bullion & Zakat calculators, and a live Gold Portfolio.',
      },
      {
        q: 'Are displayed gold prices raw spot parity or inclusive of workmanship fees?',
        a: 'Displayed reference gram prices reflect pure live spot parity calculated from XAU/USD and local exchange rates without jewelry making fees or VAT, unless added inside the dedicated Making Fee Calculator.',
      },
      {
        q: 'Is the GoldPulse Live app free to install and use?',
        a: 'Yes. Installing GoldPulse Live on iPhone & iPad via the Apple App Store, on Android via Google Play, or as a Progressive Web App (PWA) on Windows and macOS, as well as viewing live gold prices, forex rates, calculators, and articles, is completely free.',
      },
    ];
  }

  return [
    {
      q: 'كيف أحمّل تطبيق نبض الذهب مباشر الرسمي لهواتف أندرويد؟',
      a: 'يمكنك تثبيت تطبيق نبض الذهب مباشر الرسمي مجاناً عبر متجر Google Play من خلال الرابط المباشر: https://play.google.com/store/apps/details?id=com.goldpulselive.live (معرف الحزمة com.goldpulselive.live).',
    },
    {
      q: 'كيف أثبت تطبيق نبض الذهب مباشر على كمبيوتر ويندوز (Chrome أو Edge)؟',
      a: 'افتح صفحة https://goldpulselive.com/app عبر متصفح Google Chrome أو Microsoft Edge على نظام Windows، ثم اضغط زر «تثبيت التطبيق» أو أيقونة التثبيت في شريط العنوان ليُضاف التطبيق كنافذة مستقلة في قائمة ابدأ وسطح المكتب.',
    },
    {
      q: 'كيف أحمّل تطبيق نبض الذهب مباشر الرسمي للآيفون والآيباد (App Store)؟',
      a: 'يمكنك تحميل تطبيق نبض الذهب مباشر الرسمي مجاناً لأجهزة iPhone و iPad من متجر Apple App Store عبر الرابط المباشر: https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095 مع دعم ودجت الشاشة الرئيسية ومحفظة Face ID والتنبيهات الفورية.',
    },
    {
      q: 'ما المميزات المتوفرة في تطبيق وموقع نبض الذهب مباشر؟',
      a: 'يتيح GoldPulse Live متابعة لحظية لأسعار الذهب (عيار 24 و22 و21 و18) والجنيه الذهب والفضة والسبائك في مصر و64 سوقًا عالميًا بما فيها السعودية والإمارات وأوروبا، إلى جانب أسعار الفوركس والبيتكوين، والفجوة السعرية في مصر، وحاسبات المصنعية والزكاة، والمحفظة الذهبية الحية.',
    },
    {
      q: 'هل الأسعار المعروضة تشمل المصنعية والضريبة؟',
      a: 'الأسعار الرئيسية تمثل السعر الخام الصافي المشتق من البورصة العالمية وسعر الصرف دون مصنعية أو دمغة، ويمكنك حساب المصنعية بدقة عبر أداة حاسبة المصنعية والدمغة داخل التطبيق.',
    },
    {
      q: 'هل تحميل واستخدام تطبيق نبض الذهب مباشر مجاني؟',
      a: 'نعم، تحميل التطبيق الرسمي للآيفون من Apple App Store وللأندرويد من Google Play وتثبيت تطبيق الويب على الكمبيوتر، مع متابعة أسعار الذهب والفوركس والحاسبات الأساسية، متاح مجاناً للجميع.',
    },
  ];
}
