import type { DatabaseSync } from 'node:sqlite';
import type { SaghaCategoryScope, SaghaSettingsConfig } from './types';

interface SeedDistrict {
  slug: string;
  nameAr: string;
  nameEn: string;
}

interface SeedCity {
  slug: string;
  nameAr: string;
  nameEn: string;
  districts: SeedDistrict[];
}

interface SeedGovernorate {
  id: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  cities: SeedCity[];
}

export const EGYPT_GOVERNORATES_SEED: SeedGovernorate[] = [
  {
    id: 1,
    slug: 'cairo',
    nameAr: 'القاهرة',
    nameEn: 'Cairo',
    cities: [
      {
        slug: 'cairo-al-gamaliya-sagha',
        nameAr: 'الجمالية / الصاغة',
        nameEn: 'Al-Gamaliya / Al-Sagha',
        districts: [
          { slug: 'cairo-sagha-khan-el-khalili', nameAr: 'حارة الصاغة وخان الخليلي', nameEn: 'Al-Sagha & Khan El-Khalili' },
          { slug: 'cairo-sagha-muski', nameAr: 'الموسكي والأزهر', nameEn: 'Al-Muski & Al-Azhar' },
          { slug: 'cairo-downtown', nameAr: 'وسط البلد وعابدين', nameEn: 'Downtown & Abdeen' },
        ],
      },
      {
        slug: 'cairo-nasr-city',
        nameAr: 'مدينة نصر',
        nameEn: 'Nasr City',
        districts: [
          { slug: 'cairo-nasr-abbas-el-akkad', nameAr: 'عباس العقاد ومكرم عبيد', nameEn: 'Abbas El-Akkad & Makram Ebeid' },
          { slug: 'cairo-nasr-first-zone', nameAr: 'المنطقة الأولى والسادسة', nameEn: '1st & 6th Zones' },
          { slug: 'cairo-nasr-zahraa', nameAr: 'زهراء مدينة نصر والحي العاشر', nameEn: 'Zahraa Nasr City & 10th District' },
        ],
      },
      {
        slug: 'cairo-heliopolis',
        nameAr: 'مصر الجديدة',
        nameEn: 'Heliopolis',
        districts: [
          { slug: 'cairo-heliopolis-korba', nameAr: 'الكوربة وروكسي', nameEn: 'Al-Korba & Roxy' },
          { slug: 'cairo-heliopolis-el-gamea', nameAr: 'ميدان الجامع والسبع عمارات', nameEn: 'Al-Gamea Square' },
          { slug: 'cairo-heliopolis-nozha', nameAr: 'النزهة وشيراتون', nameEn: 'El-Nozha & Sheraton' },
        ],
      },
      {
        slug: 'cairo-maadi',
        nameAr: 'المعادي',
        nameEn: 'Maadi',
        districts: [
          { slug: 'cairo-maadi-sarayat', nameAr: 'المعادي السرايات ودجلة', nameEn: 'Maadi Sarayat & Degla' },
          { slug: 'cairo-maadi-zahraa', nameAr: 'زهراء المعادي والأتوستراد', nameEn: 'Zahraa Al-Maadi' },
          { slug: 'cairo-mokattam', nameAr: 'المقطم والهضبة الوسطى', nameEn: 'Mokattam' },
        ],
      },
      {
        slug: 'cairo-new-cairo',
        nameAr: 'القاهرة الجديدة / التجمع',
        nameEn: 'New Cairo / Fifth Settlement',
        districts: [
          { slug: 'cairo-fifth-settlement', nameAr: 'التجمع الخامس وشارع التسعين', nameEn: 'Fifth Settlement & 90th St' },
          { slug: 'cairo-first-settlement-rehab', nameAr: 'التجمع الأول والرحاب', nameEn: 'First Settlement & Al-Rehab' },
          { slug: 'cairo-madinaty-shorouk', nameAr: 'مدينتي والشروق', nameEn: 'Madinaty & El-Shorouk' },
        ],
      },
      {
        slug: 'cairo-shubra',
        nameAr: 'شبرا',
        nameEn: 'Shubra',
        districts: [
          { slug: 'cairo-shubra-masr', nameAr: 'شبرا مصر وخلوصي', nameEn: 'Shubra Masr & Kholousi' },
          { slug: 'cairo-rod-el-farag', nameAr: 'روض الفرج والساحل', nameEn: 'Rod El-Farag & El-Sahel' },
          { slug: 'cairo-zeitoun-ain-shams', nameAr: 'الزيتون وعين شمس', nameEn: 'El-Zeitoun & Ain Shams' },
        ],
      },
      {
        slug: 'cairo-helwan',
        nameAr: 'حلوان',
        nameEn: 'Helwan',
        districts: [
          { slug: 'cairo-helwan-center', nameAr: 'وسط حلوان وشارع شريف', nameEn: 'Central Helwan' },
          { slug: 'cairo-hadayek-helwan', nameAr: 'حدائق حلوان والمعصرة', nameEn: 'Hadayek Helwan' },
          { slug: 'cairo-manial-sayeda-zeinab', nameAr: 'المنيل والسيدة زينب', nameEn: 'El-Manial & Sayeda Zeinab' },
        ],
      },
    ],
  },
  {
    id: 2,
    slug: 'giza',
    nameAr: 'الجيزة',
    nameEn: 'Giza',
    cities: [
      {
        slug: 'giza-dokki',
        nameAr: 'الدقي',
        nameEn: 'Dokki',
        districts: [
          { slug: 'giza-dokki-mossadek', nameAr: 'شارع مصدق وميدان الدقي', nameEn: 'Mossadek St & Dokki Sq' },
          { slug: 'giza-agouza', nameAr: 'العجوزة والبحوث', nameEn: 'Agouza' },
        ],
      },
      {
        slug: 'giza-mohandessin',
        nameAr: 'المهندسين',
        nameEn: 'Mohandessin',
        districts: [
          { slug: 'giza-mohandessin-gameat-dowal', nameAr: 'جامعة الدول العربية وشهاب', nameEn: 'Gameat El-Dowal & Shehab' },
          { slug: 'giza-imbaba-kitkat', nameAr: 'الكيت كات وإمبابة', nameEn: 'Kit Kat & Imbaba' },
        ],
      },
      {
        slug: 'giza-haram',
        nameAr: 'الهرم',
        nameEn: 'Al-Haram',
        districts: [
          { slug: 'giza-haram-arish', nameAr: 'شارع الهرم والعريش', nameEn: 'Al-Haram St & El-Arish' },
          { slug: 'giza-hadayek-ahram', nameAr: 'حدائق الأهرام والمريوطية', nameEn: 'Hadayek Al-Ahram' },
        ],
      },
      {
        slug: 'giza-faisal',
        nameAr: 'فيصل',
        nameEn: 'Faisal',
        districts: [
          { slug: 'giza-faisal-talbia', nameAr: 'الطالبية والعشرين بفيصل', nameEn: 'Talbia & El-Eshreen' },
          { slug: 'giza-square-sagha', nameAr: 'ميدان الجيزة وسوق الصاغة', nameEn: 'Giza Square Gold Market' },
        ],
      },
      {
        slug: 'giza-6th-of-october',
        nameAr: '6 أكتوبر',
        nameEn: '6th of October',
        districts: [
          { slug: 'giza-october-hosary', nameAr: 'ميدان الحصري والمحور المركزي', nameEn: 'Al-Hosary Square' },
          { slug: 'giza-october-motamayez', nameAr: 'الحي المتميز وغرب سوميد', nameEn: 'Al-Motamayez & West Somid' },
        ],
      },
      {
        slug: 'giza-sheikh-zayed',
        nameAr: 'الشيخ زايد',
        nameEn: 'Sheikh Zayed',
        districts: [
          { slug: 'giza-zayed-arkan', nameAr: 'الشيخ زايد - أركان والمحور', nameEn: 'Zayed Central & Arkan' },
          { slug: 'giza-zayed-beverly', nameAr: 'بيفرلي هيلز والحي الرابع', nameEn: 'Beverly Hills & 4th District' },
        ],
      },
    ],
  },
  {
    id: 3,
    slug: 'alexandria',
    nameAr: 'الإسكندرية',
    nameEn: 'Alexandria',
    cities: [
      {
        slug: 'alex-mansheya-sagha',
        nameAr: 'المنشية / زنقة الستات',
        nameEn: 'Al-Mansheya / Zanqet El-Settat',
        districts: [
          { slug: 'alex-mansheya-france-st', nameAr: 'شارع فرنسا وسوق الصاغة بالمنشية', nameEn: 'France St & Mansheya Sagha' },
          { slug: 'alex-raml-station', nameAr: 'محطة الرمل وبحري', nameEn: 'Raml Station & Bahary' },
        ],
      },
      {
        slug: 'alex-smouha',
        nameAr: 'سموحة',
        nameEn: 'Smouha',
        districts: [
          { slug: 'alex-smouha-fawzy-moaz', nameAr: 'سموحة وشارع فوزي معاذ', nameEn: 'Smouha & Fawzy Moaz St' },
          { slug: 'alex-ibrahimia-sporting', nameAr: 'سبورتنج والإبراهيمية', nameEn: 'Sporting & Ibrahimia' },
        ],
      },
      {
        slug: 'alex-sidi-gaber',
        nameAr: 'سيدي جابر',
        nameEn: 'Sidi Gaber',
        districts: [
          { slug: 'alex-sidi-gaber-gleem', nameAr: 'سيدي جابر وجليم ورشدي', nameEn: 'Sidi Gaber, Gleem & Roushdy' },
          { slug: 'alex-louran-san-stefano', nameAr: 'لوران وسان ستيفانو', nameEn: 'Louran & San Stefano' },
        ],
      },
      {
        slug: 'alex-miami',
        nameAr: 'ميامي',
        nameEn: 'Miami',
        districts: [
          { slug: 'alex-miami-khaled-ibn-walid', nameAr: 'ميامي وسيدي بشر', nameEn: 'Miami & Sidi Bishr' },
          { slug: 'alex-montaza-mandara', nameAr: 'المنتزه والمندرة والعصافرة', nameEn: 'Montaza & Mandara' },
        ],
      },
      {
        slug: 'alex-agami',
        nameAr: 'العجمي',
        nameEn: 'Al-Agami',
        districts: [
          { slug: 'alex-agami-bitash-hanoville', nameAr: 'البيطاش والهانوفيل', nameEn: 'Bitash & Hanoville' },
          { slug: 'alex-borg-el-arab', nameAr: 'برج العرب الجديدة والعامرية', nameEn: 'Borg El-Arab & Amreya' },
        ],
      },
    ],
  },
  {
    id: 4,
    slug: 'dakahlia',
    nameAr: 'الدقهلية',
    nameEn: 'Dakahlia',
    cities: [
      {
        slug: 'dakahlia-mansoura-sekka-gedida',
        nameAr: 'المنصورة - السكة الجديدة',
        nameEn: 'Mansoura - El-Sekka El-Gedida',
        districts: [
          { slug: 'dakahlia-mansoura-sagha', nameAr: 'شارع السكة الجديدة والصاغة', nameEn: 'Sekka Gedida & Sagha' },
          { slug: 'dakahlia-mansoura-university', nameAr: 'حي الجامعة وتوريل والمشاية', nameEn: 'University District & Toreel' },
        ],
      },
      {
        slug: 'dakahlia-mit-ghamr',
        nameAr: 'ميت غمر',
        nameEn: 'Mit Ghamr',
        districts: [
          { slug: 'dakahlia-mit-ghamr-center', nameAr: 'وسط ميت غمر وسوق الصاغة', nameEn: 'Central Mit Ghamr' },
          { slug: 'dakahlia-aga-senbellawein', nameAr: 'أجا والسنبلاوين', nameEn: 'Aga & El-Senbellawein' },
        ],
      },
      {
        slug: 'dakahlia-talkha',
        nameAr: 'طلخا ودكرنس',
        nameEn: 'Talkha & Dekernes',
        districts: [
          { slug: 'dakahlia-talkha-center', nameAr: 'طلخا وشربين', nameEn: 'Talkha & Sherbin' },
          { slug: 'dakahlia-dekernes-manzala', nameAr: 'دكرنس والمنزلة', nameEn: 'Dekernes & El-Manzala' },
        ],
      },
    ],
  },
  {
    id: 5,
    slug: 'sharqia',
    nameAr: 'الشرقية',
    nameEn: 'Sharqia',
    cities: [
      {
        slug: 'sharqia-zagazig',
        nameAr: 'الزقازيق',
        nameEn: 'Zagazig',
        districts: [
          { slug: 'sharqia-zagazig-sagha', nameAr: 'شارع البوستة والصاغة بالزقازيق', nameEn: 'Al-Bosta St & Sagha' },
          { slug: 'sharqia-zagazig-kawmia', nameAr: 'القومية وفلل الجامعة', nameEn: 'Al-Kawmia & University Villas' },
        ],
      },
      {
        slug: 'sharqia-10th-of-ramadan',
        nameAr: 'العاشر من رمضان',
        nameEn: '10th of Ramadan',
        districts: [
          { slug: 'sharqia-ramadan-ordonya', nameAr: 'الأردنية والمراكز التجارية', nameEn: 'Al-Ordonya Commercial Center' },
          { slug: 'sharqia-ramadan-first', nameAr: 'المجاورة الأولى والحي الأول', nameEn: '1st District' },
        ],
      },
      {
        slug: 'sharqia-belbeis-minya-qamh',
        nameAr: 'بلبيس ومنيا القمح',
        nameEn: 'Belbeis & Minya El-Qamh',
        districts: [
          { slug: 'sharqia-belbeis-center', nameAr: 'وسط بلبيس', nameEn: 'Central Belbeis' },
          { slug: 'sharqia-minya-el-qamh-faqous', nameAr: 'منيا القمح وفاقوس', nameEn: 'Minya El-Qamh & Faqous' },
        ],
      },
    ],
  },
  {
    id: 6,
    slug: 'gharbia',
    nameAr: 'الغربية',
    nameEn: 'Gharbia',
    cities: [
      {
        slug: 'gharbia-tanta-borsa',
        nameAr: 'طنطا - شارع البورصة',
        nameEn: 'Tanta - El-Borsa St',
        districts: [
          { slug: 'gharbia-tanta-sagha', nameAr: 'شارع البورصة والصاغة والسيد البدوي', nameEn: 'El-Borsa St & Tanta Sagha' },
          { slug: 'gharbia-tanta-stad-bahr', nameAr: 'شارع البحر والاستاد', nameEn: 'El-Bahr St & Stadium' },
        ],
      },
      {
        slug: 'gharbia-mahalla',
        nameAr: 'المحلة الكبرى',
        nameEn: 'El-Mahalla El-Kubra',
        districts: [
          { slug: 'gharbia-mahalla-sagha', nameAr: 'شارع الصاغة والشون بالمحلة', nameEn: 'Mahalla Sagha & El-Shoon' },
          { slug: 'gharbia-kafr-zayat-zefta', nameAr: 'كفر الزيات وزفتى وسمنود', nameEn: 'Kafr El-Zayat, Zefta & Samannoud' },
        ],
      },
    ],
  },
  {
    id: 7,
    slug: 'qalyubia',
    nameAr: 'القليوبية',
    nameEn: 'Qalyubia',
    cities: [
      {
        slug: 'qalyubia-banha',
        nameAr: 'بنها',
        nameEn: 'Banha',
        districts: [
          { slug: 'qalyubia-banha-sagha', nameAr: 'وسط بنها وشارع الدهشان والفلل', nameEn: 'Central Banha & El-Villas' },
          { slug: 'qalyubia-toukh-qalyub', nameAr: 'قليوب وطوخ', nameEn: 'Qalyub & Toukh' },
        ],
      },
      {
        slug: 'qalyubia-shubra-el-kheima',
        nameAr: 'شبرا الخيمة والعبور',
        nameEn: 'Shubra El-Kheima & Obour',
        districts: [
          { slug: 'qalyubia-shubra-kheima-center', nameAr: 'شارع 15 مايو وبهتيم', nameEn: '15th of May St & Bahtim' },
          { slug: 'qalyubia-obour-city', nameAr: 'مدينة العبور والقناطر الخيرية', nameEn: 'Obour City & El-Qanater' },
        ],
      },
    ],
  },
  {
    id: 8,
    slug: 'monufia',
    nameAr: 'المنوفية',
    nameEn: 'Monufia',
    cities: [
      {
        slug: 'monufia-shebin-el-kom',
        nameAr: 'شبين الكوم',
        nameEn: 'Shebin El-Kom',
        districts: [
          { slug: 'monufia-shebin-sagha', nameAr: 'شارع الجلاء والصاغة بشبين الكوم', nameEn: 'El-Galaa St & Sagha' },
          { slug: 'monufia-menouf-ashmoun', nameAr: 'منوف وأشمون والباجور', nameEn: 'Menouf, Ashmoun & El-Bagour' },
        ],
      },
      {
        slug: 'monufia-sadat-city',
        nameAr: 'مدينة السادات وقويسنا',
        nameEn: 'Sadat City & Quesna',
        districts: [
          { slug: 'monufia-sadat-center', nameAr: 'المنطقة المركزية بمدينة السادات', nameEn: 'Central Sadat City' },
          { slug: 'monufia-quesna', nameAr: 'وسط قويسنا وبركة السبع', nameEn: 'Quesna & Berket El-Sabaa' },
        ],
      },
    ],
  },
  {
    id: 9,
    slug: 'beheira',
    nameAr: 'البحيرة',
    nameEn: 'Beheira',
    cities: [
      {
        slug: 'beheira-damanhour',
        nameAr: 'دمنهور',
        nameEn: 'Damanhour',
        districts: [
          { slug: 'beheira-damanhour-sagha', nameAr: 'شارع عرابي وسوق الصاغة بدمنهور', nameEn: 'Orabi St & Damanhour Sagha' },
          { slug: 'beheira-kom-hamada-itay', nameAr: 'إيتاي البارود وكوم حمادة', nameEn: 'Itay El-Baroud & Kom Hamada' },
        ],
      },
      {
        slug: 'beheira-kafr-el-dawar',
        nameAr: 'كفر الدوار ورشيد',
        nameEn: 'Kafr El-Dawar & Rashid',
        districts: [
          { slug: 'beheira-kafr-dawar-center', nameAr: 'وسط كفر الدوار وشارع المحكمة', nameEn: 'Central Kafr El-Dawar' },
          { slug: 'beheira-rashid-edku', nameAr: 'رشيد وإدكو وأبو حمص', nameEn: 'Rashid, Edku & Abu Hummus' },
        ],
      },
    ],
  },
  {
    id: 10,
    slug: 'kafr-el-sheikh',
    nameAr: 'كفر الشيخ',
    nameEn: 'Kafr El-Sheikh',
    cities: [
      {
        slug: 'kfs-city',
        nameAr: 'مدينة كفر الشيخ',
        nameEn: 'Kafr El-Sheikh City',
        districts: [
          { slug: 'kfs-nabawy-mohandes', nameAr: 'شارع النبوي المهندس والخليفة المأمون', nameEn: 'Nabawy El-Mohandes St' },
          { slug: 'kfs-sidi-salem-baltim', nameAr: 'بلطيم وسيدي سالم والحامول', nameEn: 'Baltim & Sidi Salem' },
        ],
      },
      {
        slug: 'kfs-desouk',
        nameAr: 'دسوق وفوه',
        nameEn: 'Desouk & Fuwa',
        districts: [
          { slug: 'kfs-desouk-sagha', nameAr: 'شارع سعد زغلول والصاغة بدسوق', nameEn: 'Saad Zaghloul St & Desouk Sagha' },
          { slug: 'kfs-fuwa-metoubes', nameAr: 'فوه ومطوبس وبيلا', nameEn: 'Fuwa, Metoubes & Biyala' },
        ],
      },
    ],
  },
  {
    id: 11,
    slug: 'damietta',
    nameAr: 'دمياط',
    nameEn: 'Damietta',
    cities: [
      {
        slug: 'damietta-city',
        nameAr: 'دمياط القديمة',
        nameEn: 'Damietta City',
        districts: [
          { slug: 'damietta-tejari-sagha', nameAr: 'الشارع التجاري وسوق الحسبة والصاغة', nameEn: 'Commercial St & Sagha' },
          { slug: 'damietta-faraskour-zarqa', nameAr: 'فارسكور والزرقا', nameEn: 'Faraskour & El-Zarqa' },
        ],
      },
      {
        slug: 'new-damietta-ras-el-bar',
        nameAr: 'دمياط الجديدة ورأس البر',
        nameEn: 'New Damietta & Ras El-Bar',
        districts: [
          { slug: 'new-damietta-central', nameAr: 'المنطقة المركزية بدمياط الجديدة', nameEn: 'Central New Damietta' },
          { slug: 'ras-el-bar-nil', nameAr: 'رأس البر وشارع النيل', nameEn: 'Ras El-Bar & El-Nil St' },
        ],
      },
    ],
  },
  {
    id: 12,
    slug: 'port-said',
    nameAr: 'بورسعيد',
    nameEn: 'Port Said',
    cities: [
      {
        slug: 'portsaid-east-arab',
        nameAr: 'حي الشرق وحي العرب',
        nameEn: 'Al-Sharq & Al-Arab Districts',
        districts: [
          { slug: 'portsaid-tejari-sagha', nameAr: 'شارع التجاري والبازار والصاغة', nameEn: 'El-Tejari St & Sagha' },
          { slug: 'portsaid-manakh-zohour', nameAr: 'حي المناخ والزهور والضواحي', nameEn: 'El-Manakh & El-Zohour' },
        ],
      },
      {
        slug: 'port-fouad',
        nameAr: 'بورفؤاد',
        nameEn: 'Port Fouad',
        districts: [
          { slug: 'port-fouad-center', nameAr: 'وسط بورفؤاد وميدان الملك فؤاد', nameEn: 'Central Port Fouad' },
        ],
      },
    ],
  },
  {
    id: 13,
    slug: 'ismailia',
    nameAr: 'الإسماعيلية',
    nameEn: 'Ismailia',
    cities: [
      {
        slug: 'ismailia-city',
        nameAr: 'مدينة الإسماعيلية',
        nameEn: 'Ismailia City',
        districts: [
          { slug: 'ismailia-sultan-hussein', nameAr: 'السلطان حسين والشيخ زايد والصاغة', nameEn: 'Sultan Hussein & Sheikh Zayed' },
          { slug: 'ismailia-fifth-district', nameAr: 'الحي الثالث والخامس', nameEn: '3rd & 5th Districts' },
        ],
      },
      {
        slug: 'ismailia-fayed-qantara',
        nameAr: 'فايد والقنطرة والتل الكبير',
        nameEn: 'Fayed & Qantara',
        districts: [
          { slug: 'ismailia-fayed', nameAr: 'فايد وأبو صوير', nameEn: 'Fayed & Abu Suwir' },
          { slug: 'ismailia-qantara', nameAr: 'القنطرة غرب والتل الكبير', nameEn: 'Qantara West & Tell El-Kebir' },
        ],
      },
    ],
  },
  {
    id: 14,
    slug: 'suez',
    nameAr: 'السويس',
    nameEn: 'Suez',
    cities: [
      {
        slug: 'suez-arbaeen',
        nameAr: 'حي السويس والأربعين',
        nameEn: 'Suez & Al-Arbaeen',
        districts: [
          { slug: 'suez-nemsa-sagha', nameAr: 'شارع النمسا والجيش وسوق الصاغة', nameEn: 'El-Nemsa St, El-Geish & Sagha' },
          { slug: 'suez-faisal-ataqa', nameAr: 'حي فيصل وعتاقة وبورتوفيق', nameEn: 'Faisal, Ataqa & Port Tawfiq' },
        ],
      },
    ],
  },
  {
    id: 15,
    slug: 'fayoum',
    nameAr: 'الفيوم',
    nameEn: 'Fayoum',
    cities: [
      {
        slug: 'fayoum-city',
        nameAr: 'مدينة الفيوم',
        nameEn: 'Fayoum City',
        districts: [
          { slug: 'fayoum-sagha-masalla', nameAr: 'سوق الصاغة والمسلة ولطف الله', nameEn: 'Fayoum Sagha & El-Masalla' },
          { slug: 'fayoum-ibshway-sinnuris', nameAr: 'إبشواي وسنورس وإطسا', nameEn: 'Ibshway, Sinnuris & Itsa' },
        ],
      },
    ],
  },
  {
    id: 16,
    slug: 'beni-suef',
    nameAr: 'بني سويف',
    nameEn: 'Beni Suef',
    cities: [
      {
        slug: 'beni-suef-city',
        nameAr: 'مدينة بني سويف',
        nameEn: 'Beni Suef City',
        districts: [
          { slug: 'beni-suef-sagha-riada', nameAr: 'ميدان المديرية والصاغة ومقبل', nameEn: 'Al-Modereya Sq & Sagha' },
          { slug: 'new-beni-suef-wasta', nameAr: 'بني سويف الجديدة والواسطى وببا', nameEn: 'New Beni Suef, Al-Wasta & Beba' },
        ],
      },
    ],
  },
  {
    id: 17,
    slug: 'minya',
    nameAr: 'المنيا',
    nameEn: 'Minya',
    cities: [
      {
        slug: 'minya-city',
        nameAr: 'مدينة المنيا والمنيا الجديدة',
        nameEn: 'Minya & New Minya',
        districts: [
          { slug: 'minya-husseini-sagha', nameAr: 'شارع الحسيني وطه حسين والصاغة', nameEn: 'El-Husseini St, Taha Hussein & Sagha' },
          { slug: 'new-minya-district', nameAr: 'المنيا الجديدة وأبو قرقاص', nameEn: 'New Minya & Abu Qurqas' },
        ],
      },
      {
        slug: 'minya-mallawi-maghagha',
        nameAr: 'ملوي ومغاغة وبني مزار',
        nameEn: 'Mallawi & Maghagha',
        districts: [
          { slug: 'minya-mallawi-sagha', nameAr: 'شارع الصاغة بملوي وديرمواس', nameEn: 'Mallawi Sagha' },
          { slug: 'minya-maghagha-samalout', nameAr: 'مغاغة وبني مزار وسمالوط', nameEn: 'Maghagha, Beni Mazar & Samalout' },
        ],
      },
    ],
  },
  {
    id: 18,
    slug: 'assiut',
    nameAr: 'أسيوط',
    nameEn: 'Assiut',
    cities: [
      {
        slug: 'assiut-city',
        nameAr: 'مدينة أسيوط وأسيوط الجديدة',
        nameEn: 'Assiut & New Assiut',
        districts: [
          { slug: 'assiut-qaysariya-sagha', nameAr: 'القيسارية وشارع الجمهورية والصاغة', nameEn: 'Al-Qaysariya, Gomhouria St & Sagha' },
          { slug: 'assiut-new-faryal', nameAr: 'فريال وأسيوط الجديدة', nameEn: 'Faryal & New Assiut' },
        ],
      },
      {
        slug: 'assiut-dairut-manfalut',
        nameAr: 'ديروط ومنفلوط وأبو تيج',
        nameEn: 'Dairut, Manfalut & Abu Tig',
        districts: [
          { slug: 'assiut-dairut-qusia', nameAr: 'ديروط والقوصية ومنفلوط', nameEn: 'Dairut, El-Qusia & Manfalut' },
          { slug: 'assiut-abutig', nameAr: 'أبو تيج والبداري', nameEn: 'Abu Tig & El-Badari' },
        ],
      },
    ],
  },
  {
    id: 19,
    slug: 'sohag',
    nameAr: 'سوهاج',
    nameEn: 'Sohag',
    cities: [
      {
        slug: 'sohag-city',
        nameAr: 'مدينة سوهاج وأخميم',
        nameEn: 'Sohag City & Akhmim',
        districts: [
          { slug: 'sohag-qaysariya-sagha', nameAr: 'شارع القيسارية والجمهورية والصاغة', nameEn: 'Qaysariya St, Gomhouria & Sagha' },
          { slug: 'sohag-akhmim-new', nameAr: 'شرق النيل وأخميم وسوهاج الجديدة', nameEn: 'East Nile, Akhmim & New Sohag' },
        ],
      },
      {
        slug: 'sohag-girga-tahta',
        nameAr: 'جرجا وطهطا وطما',
        nameEn: 'Girga, Tahta & Tama',
        districts: [
          { slug: 'sohag-girga-balyana', nameAr: 'جرجا والبلينا', nameEn: 'Girga & El-Balyana' },
          { slug: 'sohag-tahta-tama', nameAr: 'طهطا وطما والمراغة', nameEn: 'Tahta, Tama & El-Maragha' },
        ],
      },
    ],
  },
  {
    id: 20,
    slug: 'qena',
    nameAr: 'قنا',
    nameEn: 'Qena',
    cities: [
      {
        slug: 'qena-city',
        nameAr: 'مدينة قنا',
        nameEn: 'Qena City',
        districts: [
          { slug: 'qena-sagha-gamil', nameAr: 'شارع الجميل وسوق الصاغة بقنا', nameEn: 'El-Gamil St & Qena Sagha' },
          { slug: 'qena-qus-qift', nameAr: 'قوص وقفت وقنا الجديدة', nameEn: 'Qus, Qift & New Qena' },
        ],
      },
      {
        slug: 'qena-nag-hammadi',
        nameAr: 'نجع حمادي ودشنا',
        nameEn: 'Nag Hammadi & Dishna',
        districts: [
          { slug: 'qena-nag-hammadi-sagha', nameAr: 'شارع حسني مبارك والصاغة بنجع حمادي', nameEn: 'Central Nag Hammadi & Sagha' },
          { slug: 'qena-dishna-farshut', nameAr: 'دشنا وفرشوط وأبوتشت', nameEn: 'Dishna & Farshut' },
        ],
      },
    ],
  },
  {
    id: 21,
    slug: 'luxor',
    nameAr: 'الأقصر',
    nameEn: 'Luxor',
    cities: [
      {
        slug: 'luxor-city',
        nameAr: 'مدينة الأقصر',
        nameEn: 'Luxor City',
        districts: [
          { slug: 'luxor-station-sagha', nameAr: 'شارع المحطة والتلفزيون والصاغة', nameEn: 'Station St, TV St & Sagha' },
          { slug: 'luxor-esna-armant', nameAr: 'إسنا وأرمنت والقرنة', nameEn: 'Esna, Armant & Qurna' },
        ],
      },
    ],
  },
  {
    id: 22,
    slug: 'aswan',
    nameAr: 'أسوان',
    nameEn: 'Aswan',
    cities: [
      {
        slug: 'aswan-city',
        nameAr: 'مدينة أسوان',
        nameEn: 'Aswan City',
        districts: [
          { slug: 'aswan-sharia-souq-sagha', nameAr: 'السوق السياحي وشارع الشواربي والصاغة', nameEn: 'Tourist Souq, El-Shawarbi & Sagha' },
          { slug: 'aswan-kom-ombo-edfu', nameAr: 'كوم أمبو وإدفو وأسوان الجديدة', nameEn: 'Kom Ombo, Edfu & New Aswan' },
        ],
      },
    ],
  },
  {
    id: 23,
    slug: 'red-sea',
    nameAr: 'البحر الأحمر',
    nameEn: 'Red Sea',
    cities: [
      {
        slug: 'redsea-hurghada',
        nameAr: 'الغردقة والجونة',
        nameEn: 'Hurghada & El-Gouna',
        districts: [
          { slug: 'redsea-hurghada-dahar-sherry', nameAr: 'الدهار وشارع شيري وسقالة', nameEn: 'El-Dahar, Sherry St & Sakala' },
          { slug: 'redsea-gouna-sahl-hasheesh', nameAr: 'الجونة وسهل حشيش ومكادي', nameEn: 'El-Gouna & Sahl Hasheesh' },
        ],
      },
      {
        slug: 'redsea-safaga-marsa-alam',
        nameAr: 'سفاجا والقصير ومرسى علم',
        nameEn: 'Safaga & Marsa Alam',
        districts: [
          { slug: 'redsea-safaga-quseir', nameAr: 'سفاجا والقصير ورأس غارب', nameEn: 'Safaga, El-Quseir & Ras Gharib' },
          { slug: 'redsea-marsa-alam', nameAr: 'مرسى علم وبورت غالب', nameEn: 'Marsa Alam & Port Ghalib' },
        ],
      },
    ],
  },
  {
    id: 24,
    slug: 'new-valley',
    nameAr: 'الوادي الجديد',
    nameEn: 'New Valley',
    cities: [
      {
        slug: 'new-valley-kharga',
        nameAr: 'الخارجة والداخلة',
        nameEn: 'Kharga & Dakhla',
        districts: [
          { slug: 'new-valley-kharga-center', nameAr: 'وسط الخارجة وشارع جمال عبد الناصر', nameEn: 'Central Kharga' },
          { slug: 'new-valley-dakhla-farafra', nameAr: 'موط بالداخلة والفرافرة', nameEn: 'Mut (Dakhla) & Farafra' },
        ],
      },
    ],
  },
  {
    id: 25,
    slug: 'matrouh',
    nameAr: 'مطروح',
    nameEn: 'Matrouh',
    cities: [
      {
        slug: 'matrouh-marsa-matrouh',
        nameAr: 'مرسى مطروح',
        nameEn: 'Marsa Matrouh',
        districts: [
          { slug: 'matrouh-alex-st-sagha', nameAr: 'شارع الإسكندرية وسوق ليبيا والصاغة', nameEn: 'Alexandria St & Sagha' },
          { slug: 'matrouh-siwa', nameAr: 'سيوة والنجيلة', nameEn: 'Siwa & El-Negaila' },
        ],
      },
      {
        slug: 'matrouh-new-alamein',
        nameAr: 'العلمين الجديدة والساحل الشمالي',
        nameEn: 'New Alamein & North Coast',
        districts: [
          { slug: 'matrouh-alamein-marina', nameAr: 'العلمين الجديدة ومارينا وسيدي عبد الرحمن', nameEn: 'New Alamein & Marina' },
          { slug: 'matrouh-hammam-dabaa', nameAr: 'الحمام والضبعة', nameEn: 'El-Hammam & El-Dabaa' },
        ],
      },
    ],
  },
  {
    id: 26,
    slug: 'north-sinai',
    nameAr: 'شمال سيناء',
    nameEn: 'North Sinai',
    cities: [
      {
        slug: 'north-sinai-arish',
        nameAr: 'العريش وبئر العبد',
        nameEn: 'Al-Arish & Bir al-Abd',
        districts: [
          { slug: 'north-sinai-arish-23july', nameAr: 'شارع 23 يوليو ووسط العريش', nameEn: '23rd July St & Central Arish' },
          { slug: 'north-sinai-bir-abd-zowayid', nameAr: 'بئر العبد والشيخ زويد', nameEn: 'Bir al-Abd & Sheikh Zuweid' },
        ],
      },
    ],
  },
  {
    id: 27,
    slug: 'south-sinai',
    nameAr: 'جنوب سيناء',
    nameEn: 'South Sinai',
    cities: [
      {
        slug: 'south-sinai-sharm',
        nameAr: 'شرم الشيخ ودهب',
        nameEn: 'Sharm El-Sheikh & Dahab',
        districts: [
          { slug: 'south-sinai-sharm-old-market', nameAr: 'السوق القديم وخليج نعمة بشرم الشيخ', nameEn: 'Old Market & Naama Bay' },
          { slug: 'south-sinai-dahab-nuweiba', nameAr: 'دهب ونويبع', nameEn: 'Dahab & Nuweiba' },
        ],
      },
      {
        slug: 'south-sinai-el-tor',
        nameAr: 'الطور ورأس سدر',
        nameEn: 'El-Tor & Ras Sudr',
        districts: [
          { slug: 'south-sinai-tor-center', nameAr: 'المنشية ووسط الطور ورأس سدر', nameEn: 'Central El-Tor & Ras Sudr' },
        ],
      },
    ],
  },
];

export const SAGHA_OFFICIAL_CATEGORIES: Array<{
  id: string;
  scope: SaghaCategoryScope;
  slug: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  sortOrder: number;
}> = [
  { id: 'rings', scope: 'both', slug: 'rings', nameAr: 'خواتم', nameEn: 'Rings', icon: 'Gem', sortOrder: 1 },
  { id: 'wedding-bands', scope: 'both', slug: 'wedding-bands', nameAr: 'دبل', nameEn: 'Wedding Bands', icon: 'CircleDot', sortOrder: 2 },
  { id: 'chains', scope: 'both', slug: 'chains', nameAr: 'سلاسل', nameEn: 'Chains', icon: 'Link', sortOrder: 3 },
  { id: 'bangles', scope: 'both', slug: 'bangles', nameAr: 'غوايش', nameEn: 'Bangles', icon: 'Circle', sortOrder: 4 },
  { id: 'bracelets', scope: 'both', slug: 'bracelets', nameAr: 'أساور', nameEn: 'Bracelets', icon: 'Sparkles', sortOrder: 5 },
  { id: 'sets', scope: 'both', slug: 'sets', nameAr: 'أطقم', nameEn: 'Jewelry Sets', icon: 'Crown', sortOrder: 6 },
  { id: 'earrings', scope: 'both', slug: 'earrings', nameAr: 'حلق', nameEn: 'Earrings', icon: 'Star', sortOrder: 7 },
  { id: 'gold-coins', scope: 'bullion', slug: 'gold-coins', nameAr: 'جنيهات ذهب', nameEn: 'Gold Coins', icon: 'Coins', sortOrder: 8 },
  { id: 'bullion', scope: 'bullion', slug: 'bullion', nameAr: 'سبائك', nameEn: 'Gold Bullion', icon: 'Layers', sortOrder: 9 },
  { id: 'other', scope: 'both', slug: 'other', nameAr: 'أخرى', nameEn: 'Other', icon: 'Package', sortOrder: 10 },
];

export const DEFAULT_SAGHA_SETTINGS: SaghaSettingsConfig = {
  // Platform
  enableUsedGold: true,
  enableShopsDirectory: true,
  enableMerchantStores: true,
  requireProductModeration: false,
  maintenanceBannerAr: '',
  maintenanceBannerEn: '',

  // Privacy
  defaultShowPhone: true,
  defaultShowWhatsapp: true,
  requireAuthToViewPhone: false,
  hideExactMapPinByDefault: false,

  // Contact
  supportPhone: '',
  supportWhatsapp: '',
  supportEmail: 'support@goldpulselive.com',
  allowPhoneContact: true,
  allowWhatsappContact: true,

  // Uploads & Durations
  maxImagesPerListing: 8,
  maxImageSizeMb: 8,
  maxShopGalleryImages: 12,
  maxKycDocs: 4,
  listingExpiryDays: 30,
  listingRenewalDays: 30,
  maxListingRenewals: 5,
  listingExpiryWarningDays: 3,
  storeExpiryWarningDays: 5,
};

export function seedSaghaReferenceData(db: DatabaseSync): void {
  const nowIso = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE;');
  try {
    const insertLocation = db.prepare(`
      INSERT OR IGNORE INTO sagha_locations (id, parent_id, level, slug, name_ar, name_en, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);

    for (let gIdx = 0; gIdx < EGYPT_GOVERNORATES_SEED.length; gIdx++) {
      const gov = EGYPT_GOVERNORATES_SEED[gIdx];
      insertLocation.run(gov.id, null, 'governorate', gov.slug, gov.nameAr, gov.nameEn, gIdx + 1);

      for (let cIdx = 0; cIdx < gov.cities.length; cIdx++) {
        const city = gov.cities[cIdx];
        const cityId = gov.id * 100 + (cIdx + 1);
        insertLocation.run(cityId, gov.id, 'city', city.slug, city.nameAr, city.nameEn, cIdx + 1);

        for (let dIdx = 0; dIdx < city.districts.length; dIdx++) {
          const dist = city.districts[dIdx];
          const distId = cityId * 100 + (dIdx + 1);
          insertLocation.run(distId, cityId, 'district', dist.slug, dist.nameAr, dist.nameEn, dIdx + 1);
        }
      }
    }

    const insertCategory = db.prepare(`
      INSERT OR IGNORE INTO sagha_categories (id, scope, slug, name_ar, name_en, icon, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const cat of SAGHA_OFFICIAL_CATEGORIES) {
      insertCategory.run(cat.id, cat.scope, cat.slug, cat.nameAr, cat.nameEn, cat.icon, cat.sortOrder);
    }

    const defaultFeatures = [
      'متجر إلكتروني كامل لعرض المشغولات والسبائك الذهبية',
      'ربط السعر الاسترشادي اللحظي للذهب مع تسعير المصنعية',
      'ظهور المتجر ومنتجاته في قسم المتاجر المعتمدة ونتائج البحث',
      'إحصائيات المشاهدات ونقرات الهاتف وواتساب المباشرة',
      'حتى 200 منتج ذهبي نشط مع 8 صور عالية الجودة لكل منتج',
    ];

    db.prepare(`
      INSERT OR IGNORE INTO sagha_store_plans (
        id, code, name_ar, name_en,
        monthly_price_egp, annual_price_egp, launch_discount_pct, trial_days,
        currency, max_products, max_images_per_product, features_json, is_active, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      'plan_sagha_standard',
      'standard_store',
      'متجر الصاغة التجاري',
      'Al-Sagha Merchant Store',
      99,
      990,
      0,
      0,
      'EGP',
      200,
      8,
      JSON.stringify(defaultFeatures),
      nowIso
    );

    const insertSetting = db.prepare(`
      INSERT OR IGNORE INTO sagha_settings (key, value_json, updated_by, updated_at)
      VALUES (?, ?, 'system_seed', ?)
    `);
    for (const [k, v] of Object.entries(DEFAULT_SAGHA_SETTINGS)) {
      insertSetting.run(k, JSON.stringify(v), nowIso);
    }

    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
}
