import type { KnowledgeArticle } from './types';

const CRYPTO_SOURCES = [
  { name: 'Bitcoin Whitepaper — Satoshi Nakamoto (bitcoin.org)', url: 'https://bitcoin.org/bitcoin.pdf' },
  { name: 'Ethereum Foundation Documentation (ethereum.org)', url: 'https://ethereum.org/en/developers/docs/' },
  { name: 'GoldPulse Live Live Cryptocurrency Markets', url: 'https://goldpulselive.com/cryptocurrencies' },
];

export const CRYPTO_KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    slug: 'what-is-bitcoin',
    category: 'crypto',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث الأصول الرقمية والأسواق',
    authorRoleEn: 'Digital Assets & Market Structure Unit',
    imageUrl: '/assets/goldprice/bitcoin-coin.webp',
    imageAltAr: 'البيتكوين Bitcoin وآلية الندرة الرقمية وإثبات العمل',
    imageAltEn: 'Bitcoin decentralized digital currency and 21 million fixed supply cap',
    titleAr: 'ما هو البيتكوين (Bitcoin)؟ وكيف يعمل مقارنة بالذهب؟',
    titleEn: 'What Is Bitcoin? Fixed Supply, Proof of Work & Digital Gold Comparison',
    metaTitleAr: 'ما هو البيتكوين (Bitcoin)؟ شرح الشبكة وسقف 21 مليون والفرق عن الذهب | نبض الذهب مباشر',
    metaTitleEn: 'What Is Bitcoin (BTC)? Architecture, Halving & Gold Comparison | نبض الذهب مباشر',
    metaDescriptionAr: 'شرح علمي مبسط لعملة البيتكوين، تأسيسها، سقف الـ 21 مليون عملة، دورات التنصيف (Halving)، ومقارنتها بالذهب من حيث الندرة والتقلب.',
    metaDescriptionEn: 'Objective guide explaining Bitcoin’s 21M supply cap, Proof-of-Work mining, halving cycles, and how BTC compares to physical gold.',
    introAr: 'البيتكوين (Bitcoin / BTC) هو أول شبكة نقد رقمي لامركزية تعمل من النظير إلى النظير دون حاجة لبنك مركزي أو وسيط لإتمام التسويات، وقد طُرِحت ورقته البيضاء عام 2008 وانطلقت شبكته في يناير 2009.',
    introEn: 'Bitcoin (BTC) is the world’s first decentralized peer-to-peer digital monetary network, introduced in 2008 and launched in January 2009 to settle transactions without central intermediaries.',
    sectionsAr: [
      {
        h2: 'ندرة مبرمجة بسقف 21 مليون بيتكوين',
        paragraphs: [
          'على عكس العملات الورقية التي تخضع للسياسة النقدية، يفرض بروتوكول البيتكوين حدًا أقصى صارمًا لا يتجاوز 21 مليون عملة. وتقل مكافأة التعدين إلى النصف كل أربع سنوات تقريبًا في حدث يُعرف بالتنصيف (Halving) للتحكم في معدل الإصدار.',
          'تؤمّن الشبكة آلية إثبات العمل (Proof of Work) عبر آلاف العقد والمدققين حول العالم لمنع التزوير أو الإنفاق المزدوج.'
        ],
      },
      {
        h2: 'البيتكوين مقابل الذهب الفعلي',
        paragraphs: [
          'يُلقب البيتكوين أحيانًا بالذهب الرقمي لاشتراكهما في ميزة الندرة واستقلالهما عن طباعة النقود؛ لكنهما يختلفان جوهريًا في درجة التقلب التاريخي — فالبيتكوين يتحرك بحدّة أعلى بكثير خلال الدورات السعرية مقارنة باستقرار الذهب عبر آلاف السنين.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Fixed 21-Million Cap & Proof-of-Work Consensus',
        paragraphs: [
          'Bitcoin enforces a transparent hard limit of 21 million BTC via cryptographic Proof of Work, halving new block issuance roughly every four years to slow supply inflation.'
        ],
      },
      {
        h2: 'Comparing Bitcoin to Physical Gold',
        paragraphs: [
          'While both share scarcity and non-sovereign independence, BTC exhibits dramatically higher short- and medium-term price volatility than centuries-tested physical bullion.'
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة البيتكوين بالذهب المادي',
      headers: ['المعيار', 'البيتكوين (BTC)', 'الذهب المادي (XAU)'],
      rows: [
        ['الطبيعة', 'سجل رقمي مشفّر على شبكة عالمية', 'معدن فيزيائي ثمين عبر التاريخ'],
        ['سقف العرض', '21 مليون وحدة برمجيًا', 'محدود بتكلفة الاستخراج والتعدين'],
        ['التقلب السعري', 'مرتفع جدًا (24/7)', 'منخفض إلى متوسط مقارنة بالكريبتو'],
        ['ساعات التداول', 'مفتوح 24 ساعة × 7 أيام', '5 أيام بالبورصات وأيام العمل محليًا'],
      ],
    },
    tableEn: {
      caption: 'Bitcoin (BTC) vs. Physical Gold (XAU)',
      headers: ['Attribute', 'Bitcoin (BTC)', 'Physical Gold (XAU)'],
      rows: [
        ['Form', 'Decentralized cryptographic ledger', 'Tangible precious metal'],
        ['Supply Discipline', 'Hard-capped at 21 million BTC', 'Constrained by mining geology'],
        ['Historical Volatility', 'High', 'Low to moderate'],
        ['Market Hours', '24/7 continuous trading', '24/5 wholesale + local shop hours'],
      ],
    },
    faqsAr: [
      { q: 'هل يجب شراء بيتكوين كامل فقط؟', a: 'لا؛ كل بيتكوين واحد ينقسم إلى 100 مليون وحدة صغيرة تُسمى ساتوشي (Satoshi).' },
      { q: 'أين أتابع سعر البيتكوين اللحظي؟', a: 'على صفحة العملات الرقمية وسعر البيتكوين المباشر في GoldPulse Live عبر /cryptocurrencies/bitcoin.' },
      { q: 'هل البيتكوين استثمار مضمون؟', a: 'لا؛ يشهد البيتكوين دورات هبوط تاريخية قد تتجاوز 50%-70%، ولا ينبغي استثمار أموال لا تتحمل تقلباتها.' },
    ],
    faqsEn: [
      { q: 'Do you have to buy a whole Bitcoin?', a: 'No — each BTC divides into 100,000,000 satoshis, allowing small fractional purchases.' },
      { q: 'Where can I track live BTC/USD price?', a: 'Visit /cryptocurrencies/bitcoin on GoldPulse Live.' },
      { q: 'Does GoldPulse Live recommend buying crypto?', a: 'No — نبض الذهب مباشر strictly provides market data and educational analysis, never financial advice.' },
    ],
    relatedLinks: [
      { labelAr: 'سعر البيتكوين BTC/USD مباشر', labelEn: 'Live Bitcoin Price', path: '/cryptocurrencies/bitcoin' },
      { labelAr: 'ما هي الإيثيريوم Ethereum؟', labelEn: 'What Is Ethereum?', path: '/articles/what-is-ethereum' },
      { labelAr: 'مخاطر الاستثمار في الكريبتو', labelEn: 'Crypto Investment Risks', path: '/articles/cryptocurrency-investment-risks' },
    ],
    sources: CRYPTO_SOURCES,
  },
  {
    slug: 'what-is-ethereum',
    category: 'crypto',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث الأصول الرقمية والأسواق',
    authorRoleEn: 'Digital Assets & Market Structure Unit',
    imageUrl: '/assets/goldprice/bitcoin-coin.webp',
    imageAltAr: 'الإيثيريوم Ethereum والعقود الذكية وبناء التوكنز',
    imageAltEn: 'Ethereum smart contracts, ETH gas fees, and Proof-of-Stake architecture',
    titleAr: 'ما هي الإيثيريوم (Ethereum)؟ شرح العقود الذكية وETH',
    titleEn: 'What Is Ethereum? Smart Contracts, Gas Fees & Proof of Stake',
    metaTitleAr: 'ما هي الإيثيريوم (Ethereum / ETH)؟ العقود الذكية وإثبات الحصة | نبض الذهب مباشر',
    metaTitleEn: 'What Is Ethereum (ETH)? Smart Contracts, ERC-20 & Staking | نبض الذهب مباشر',
    metaDescriptionAr: 'تعرف على شبكة الإيثيريوم وعملتها ETH، كيفية عمل العقود الذكية والتطبيقات اللامركزية (dApps)، ومعيار التوكنز ERC-20 ورسوم الغاز.',
    metaDescriptionEn: 'Clear overview of Ethereum: programmable smart contracts, Proof of Stake consensus, ETH gas fees, and the ERC-20 token ecosystem.',
    introAr: 'إذا كان البيتكوين قد بُني أساسًا ليكون دفتر حسابات نقديًا رقميًا، فقد جاءت شبكة الإيثيريوم (Ethereum) التي انطلقت عام 2015 لتوسيع مفهوم البلوكشين إلى حاسوب عالمي لامركزي يشغّل العقود الذكية والبرمجيات المالية.',
    introEn: 'While Bitcoin focused on decentralized digital money, Ethereum (launched in 2015) expanded blockchain into a programmable global computing layer executing transparent smart contracts.',
    sectionsAr: [
      {
        h2: 'العقود الذكية ووقود الشبكة (ETH & Gas)',
        paragraphs: [
          'العقد الذكي (Smart Contract) هو برنامج مكتوب بشيفرة عامة على الشبكة ينفذ شروطًا محددة تلقائيًا بمجرد تحققها دون تدخل بشري. وتُدفع رسوم تشغيل هذه العمليات بعملة ETH تحت مسمى "رسوم الغاز" (Gas Fees).',
          'في عام 2022 تحوّلت الإيثيريوم إلى آلية إثبات الحصة (Proof of Stake) مما خفض استهلاك الطاقة بأكثر من 99%.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Smart Contracts & Proof-of-Stake Economics',
        paragraphs: [
          'Smart contracts automate deterministic agreements on-chain, powered by ETH gas fees. After the 2022 Merge to Proof of Stake, validators secure the network through staked ETH with >99% lower energy demand.'
        ],
      },
    ],
    tableAr: {
      caption: 'الإيثيريوم مقابل البيتكوين في الدور التقني',
      headers: ['الميزة', 'بيتكوين (BTC)', 'إيثيريوم (ETH)'],
      rows: [
        ['الهدف التأسيسي', 'نقود رقمية ومخزن قيمة', 'منصة عقود ذكية وتطبيقات لامركزية'],
        ['آلية الإجماع الحالية', 'إثبات العمل (Proof of Work)', 'إثبات الحصة (Proof of Stake)'],
        ['معايير التوكنز', 'محدودة قياسيًا', 'معايير واسعة أبرزها ERC-20 وERC-721'],
      ],
    },
    tableEn: {
      caption: 'Bitcoin vs. Ethereum Core Design',
      headers: ['Dimension', 'Bitcoin (BTC)', 'Ethereum (ETH)'],
      rows: [
        ['Primary Mission', 'Digital settlement & store of value', 'Programmable smart-contract platform'],
        ['Consensus', 'Proof of Work', 'Proof of Stake'],
        ['Token Standards', 'Minimal base layer', 'Broad ecosystem (ERC-20, ERC-721, L2 rollups)'],
      ],
    },
    faqsAr: [
      { q: 'ما معيار ERC-20؟', a: 'هو المعيار التقني الأشهر لإصدار التوكنز والعملات المستقرة فوق شبكة الإيثيريوم.' },
      { q: 'لماذا ترتفع رسوم الغاز أحيانًا؟', a: 'تعتمد رسوم الغاز على زحام الشبكة وقت التنفيذ؛ فكلما زاد الطلب على مساحة الكتلة ارتفعت الرسوم، وهو ما تعالجه شبكات الطبقة الثانية (Layer 2).' },
      { q: 'أين أتابع سعر الإيثيريوم؟', a: 'عبر صفحة العملات الرقمية المباشرة على GoldPulse Live.' },
    ],
    faqsEn: [
      { q: 'What is ETH Gas?', a: 'The transaction fee paid in ETH to compensate validators for computation and block storage.' },
      { q: 'What is an ERC-20 token?', a: 'A standardized smart-contract token built on top of Ethereum rather than its own blockchain.' },
      { q: 'Does ETH have a fixed 21M supply like BTC?', a: 'No — ETH issuance adapts dynamically based on validator staking and EIP-1559 fee burning.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار العملات الرقمية مباشر', labelEn: 'Crypto Market Hub', path: '/cryptocurrencies' },
      { labelAr: 'الفرق بين العملات والتوكنز', labelEn: 'Coins vs. Tokens', path: '/articles/coins-vs-tokens-difference' },
      { labelAr: 'كيف تعمل تقنية Blockchain؟', labelEn: 'How Blockchain Works', path: '/articles/how-blockchain-works' },
    ],
    sources: CRYPTO_SOURCES,
  },
  {
    slug: 'how-blockchain-works',
    category: 'crypto',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث الأصول الرقمية والأسواق',
    authorRoleEn: 'Digital Assets & Market Structure Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'شرح تقنية البلوكشين وسلسلة الكتل الموزعة',
    imageAltEn: 'How distributed blockchain blocks, cryptographic hashes, and consensus work',
    titleAr: 'كيف تعمل تقنية البلوكشين (Blockchain)؟ شرح مبسط لآلية العمل',
    titleEn: 'How Does Blockchain Work? Distributed Ledgers & Cryptographic Security',
    metaTitleAr: 'كيف تعمل تقنية البلوكشين (Blockchain)؟ الكتل والتشفير واللامركزية | نبض الذهب مباشر',
    metaTitleEn: 'How Blockchain Works: Blocks, Hashing & Consensus Explained | نبض الذهب مباشر',
    metaDescriptionAr: 'فهم تقنية سلسلة الكتل (Blockchain): كيف تترابط الكتل عبر التجزئة التشفيرية Hash، دور العقد الموزعة، ولماذا يصعب تعديل السجلات السابقة.',
    metaDescriptionEn: 'Step-by-step explanation of blockchain architecture: distributed nodes, SHA-256 cryptographic linking, and consensus verification.',
    introAr: 'البلوكشين (سلسلة الكتل) هو سجل رقمي موزع مشترك بين آلاف أجهزة الحاسوب المستقلة (Nodes) حول العالم، تُجمع فيه المعاملات في "كتل" زمنية متصلة ببعضها تشفيريًا بحيث تصبح أي محاولة لتزوير معاملة قديمة مرفوضة فورًا من باقي الشبكة.',
    introEn: 'A blockchain is a shared distributed ledger synchronized across independent nodes worldwide, grouping verified transactions into cryptographically linked blocks that resist retroactive tampering.',
    sectionsAr: [
      {
        h2: 'المسار الرباعي لكل معاملة على البلوكشين',
        paragraphs: [
          '1. توقيع المعاملة بالمفتاح الخاص للمرسل وإذاعتها للشبكة.',
          '2. فحص صحتها من العقد الموزعة (التأكد من توفر الرصيد وصحة التوقيع الرقمي).',
          '3. تجميع المعاملات داخل كتلة جديدة وحساب بصمة تشفيرية (Hash) تدمج بصمة الكتلة السابقة معها.',
          '4. إضافة الكتلة وتحديث النسخة المتطابقة لدى جميع العقد.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Four Lifecycle Stages of an On-Chain Transaction',
        paragraphs: [
          '1) Cryptographic signing via private key; 2) Peer validation across nodes; 3) Block assembly linking the previous block’s hash; 4) Consensus finality across the distributed ledger.'
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة السجل البنكي التقليدي مع البلوكشين العام',
      headers: ['الخاصية', 'قاعدة البيانات المركزية', 'البلوكشين العام'],
      rows: [
        ['النسخ والتحكم', 'مملوكة ومدارة من جهة واحدة', 'موزعة لدى آلاف العقد المستقلة'],
        ['الشفافية', 'خاصة بمالك القاعدة', 'عامة وقابلة للتدقيق لأي مستخدم'],
        ['تعديل الماضي', 'ممكن لمن يملك صلاحية الإدارة', 'شبه مستحيل عمليًا دون اختراق الشبكة كلها'],
      ],
    },
    tableEn: {
      caption: 'Centralized Database vs. Public Blockchain',
      headers: ['Property', 'Central Database', 'Public Blockchain'],
      rows: [
        ['Control', 'Single operator', 'Distributed independent nodes'],
        ['Auditability', 'Private internal logs', 'Publicly verifiable ledger'],
        ['Immutability', 'Admin-modifiable', 'Cryptographically tamper-resistant'],
      ],
    },
    faqsAr: [
      { q: 'هل كل بلوكشين عام يحمل نفس الأمان؟', a: 'لا؛ يعتمد الأمان الفعلي على مدى لامركزية المدققين وقوة الحوسبة أو رأس المال المؤمّن للشبكة.' },
      { q: 'ما هو الـ Hash؟', a: 'دالة رياضية وحيدة الاتجاه تحوّل أي حجم بيانات إلى بصمة طولها ثابت؛ تغيير حرف واحد يغيّر البصمة كليًا.' },
      { q: 'هل البلوكشين يساوي العملات المشفرة فقط؟', a: 'تُعد العملات المشفرة التطبيق الأوسع، لكن البنية تُستخدم أيضًا في التسويات وتوثيق سلاسل الإمداد.' },
    ],
    faqsEn: [
      { q: 'Why does changing one old record break the chain?', a: 'Because modifying an earlier block alters its hash, invalidating every subsequent block’s reference hash.' },
      { q: 'Are all blockchains completely decentralized?', a: 'No — smaller networks with few validators carry higher centralization and 51%-attack risk.' },
      { q: 'What protects user balances?', a: 'Asymmetric public/private key cryptography.' },
    ],
    relatedLinks: [
      { labelAr: 'ما هو البيتكوين؟', labelEn: 'What Is Bitcoin?', path: '/articles/what-is-bitcoin' },
      { labelAr: 'ما هي المحافظ الرقمية؟', labelEn: 'Crypto Wallets Explained', path: '/articles/what-are-crypto-wallets' },
      { labelAr: 'العملات الرقمية مباشر', labelEn: 'Live Crypto Prices', path: '/cryptocurrencies' },
    ],
    sources: CRYPTO_SOURCES,
  },
  {
    slug: 'coins-vs-tokens-difference',
    category: 'crypto',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث الأصول الرقمية والأسواق',
    authorRoleEn: 'Digital Assets & Market Structure Unit',
    imageUrl: '/assets/goldprice/bitcoin-coin.webp',
    imageAltAr: 'الفرق التقني والمالي بين العملات الرقمية Coins والتوكنز Tokens',
    imageAltEn: 'Technical difference between native blockchain Coins and smart-contract Tokens',
    titleAr: 'ما الفرق بين العملات الرقمية (Coins) والتوكنز (Tokens)؟',
    titleEn: 'Crypto Coins vs. Tokens: Technical Architecture & Use Cases',
    metaTitleAr: 'الفرق بين العملة الرقمية (Coin) والتوكن (Token) في البلوكشين | نبض الذهب مباشر',
    metaTitleEn: 'Coins vs. Tokens Explained: Native Chains vs. Smart Contracts | نبض الذهب مباشر',
    metaDescriptionAr: 'توضيح الفارق الدقيق بين العملة المستقلة على شبكتها الخاصة (مثل BTC وETH وSOL) والتوكن المنشأ بعقد ذكي (مثل USDT وUNI) وأنواعه.',
    metaDescriptionEn: 'Understand why BTC, ETH, and SOL are native coins while stablecoins like USDT/USDC and governance assets are smart-contract tokens.',
    introAr: 'في عالم الكريبتو كثيرًا ما تُستخدم كلمتا "عملة" (Coin) و"توكن" (Token) بالتبادل إعلاميًا؛ لكن هناك فارقًا هندسيًا وماليًا واضحًا بين أصل يشغّل شبكة بلوكشين مستقلة خاصة به، وأصل مبني فوق شبكة موجودة مسبقًا.',
    introEn: 'Media coverage often uses "coin" and "token" interchangeably, yet technically they denote distinct infrastructure layers: standalone native blockchains versus smart-contract assets issued on existing chains.',
    sectionsAr: [
      {
        h2: 'العملة الأصلية (Coin) مقابل الرمز الذكي (Token)',
        paragraphs: [
          'العملة (Coin): تمتلك شبكتها الخاصة المستقلة وتُستخدم لدفع رسوم الشبكة وتأمينها، مثل Bitcoin (BTC) وEthereum (ETH) وSolana (SOL).',
          'التوكن (Token): ينشأ عبر عقد ذكي فوق شبكة أخرى ولا يمتلك بلوكشين مستقلاً، مثل العملات المستقرة (USDT, USDC) أو توكنز التطبيقات اللامركزية والحوكمة.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Native Layer-1 Coins vs. Application-Layer Tokens',
        paragraphs: [
          'Coins operate their own independent ledger and pay base transaction fees (BTC, ETH, SOL). Tokens run via smart contracts hosted on a parent blockchain (such as ERC-20 USDT or DeFi governance tokens).'
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة العملات الأصلية والتوكنز',
      headers: ['المعيار', 'Coin (عملة أصلية)', 'Token (توكن)'],
      rows: [
        ['البنية التحتية', 'تمتلك بلوكشين مستقلاً خاصًا بها', 'تعمل فوق بلوكشين مستضيف (مثل Ethereum)'],
        ['رسوم المعاملات', 'تُدفع بالعملة نفسها', 'يتطلب وجود العملة الأصلية للشبكة لدفع الغاز'],
        ['أمثلة واضحة', 'BTC، ETH، SOL، BNB', 'USDT، USDC، LINK، UNI'],
      ],
    },
    tableEn: {
      caption: 'Coins vs. Tokens Comparison',
      headers: ['Feature', 'Native Coin', 'Token'],
      rows: [
        ['Infrastructure', 'Own standalone blockchain', 'Built via smart contract on host chain'],
        ['Gas Fee Asset', 'Paid in the coin itself', 'Requires host chain native coin for gas'],
        ['Examples', 'BTC, ETH, SOL', 'USDT, USDC, LINK, UNI'],
      ],
    },
    faqsAr: [
      { q: 'لماذا أحتاج ETH لإرسال توكن USDT-ERC20؟', a: 'لأن الشبكة المضيفة (Ethereum) تتقاضى رسوم الغاز بعملتها الأصلية ETH فقط.' },
      { q: 'هل التوكن أضعف من العملة بالضرورة؟', a: 'لا؛ لكنه يحمل مخاطر إضافية مرتبطة بأمان العقد الذكي الخاص به وباعتماديته على الشبكة الأم.' },
      { q: 'هل العملات المستقرة (Stablecoins) تُعد توكنز؟', a: 'نعم، في الغالبية العظمى تصدر كتوكنز على شبكات مثل Ethereum وTron وSolana.' },
    ],
    faqsEn: [
      { q: 'Why do I need native ETH to transfer an ERC-20 token?', a: 'Because Ethereum validators require gas fees settled in native ETH.' },
      { q: 'Do tokens carry additional technical risk?', a: 'Yes — beyond host-chain security, tokens depend on smart-contract code quality and issuer governance.' },
      { q: 'Where can I check top coins live?', a: 'Visit /cryptocurrencies on GoldPulse Live.' },
    ],
    relatedLinks: [
      { labelAr: 'ما هي الإيثيريوم (ETH)؟', labelEn: 'What Is Ethereum?', path: '/articles/what-is-ethereum' },
      { labelAr: 'أسعار العملات الرقمية', labelEn: 'Cryptocurrencies Hub', path: '/cryptocurrencies' },
      { labelAr: 'فهم القيمة السوقية Market Cap', labelEn: 'Crypto Market Cap Guide', path: '/articles/understanding-crypto-market-cap' },
    ],
    sources: CRYPTO_SOURCES,
  },
  {
    slug: 'what-are-crypto-wallets',
    category: 'crypto',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث الأصول الرقمية والأسواق',
    authorRoleEn: 'Digital Assets & Market Structure Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'شرح المحافظ الرقمية الساخنة والباردة وحماية عبارة الاسترداد',
    imageAltEn: 'Hot vs cold crypto wallets, public addresses, and seed phrase security',
    titleAr: 'ما هي المحافظ الرقمية؟ الفرق بين المحفظة الساخنة والباردة',
    titleEn: 'What Are Crypto Wallets? Hot vs. Cold Storage & Seed Security',
    metaTitleAr: 'ما هي المحافظ الرقمية؟ المحفظة الساخنة والباردة وعبارة الاسترداد | نبض الذهب مباشر',
    metaTitleEn: 'Crypto Wallets Explained: Hot vs. Cold Storage Security | نبض الذهب مباشر',
    metaDescriptionAr: 'كيف تعمل محفظة العملات المشفرة، حقيقة أنها تحفظ المفاتيح الخاصة لا العملات نفسها، مقارنة المحافظ الساخنة والباردة، وحماية Seed Phrase.',
    metaDescriptionEn: 'Understand private vs. public keys, custodial exchanges vs. non-custodial wallets, hardware cold storage, and offline seed-phrase rules.',
    introAr: 'المعلومة الأهم التي يغفلها كثيرون هي أن المحفظة الرقمية لا "تخزّن" العملات بداخلها فعليًا؛ العملات تظل مسجلة دائمًا على البلوكشين، بينما تحفظ المحفظة "مفتاحك الخاص" الذي يثبت ملكيتك ويوقّع على التحويلات.',
    introEn: 'A cryptocurrency wallet does not physically hold coins inside your phone or USB drive—assets stay on the public blockchain while your wallet safeguards the cryptographic private keys proving ownership.',
    sectionsAr: [
      {
        h2: 'أنواع المحافظ وأهم قاعدة لحماية عبارة الاسترداد',
        paragraphs: [
          'المحفظة الساخنة (Hot Wallet): تطبيق على الهاتف أو المتصفح متصل بالإنترنت ومريح للاستخدام المتكرر، لكنه معرّض لمخاطر التصيد والبرمجيات الخبيثة. المحفظة الباردة (Cold/Hardware Wallet): جهاز مادي منفصل يوقّع المعاملات دون اتصال مفتوح بالإنترنت ويُعد المعيار الأعلى لأرصدة الادخار الطويل.'
        ],
        bullets: [
          'احفظ عبارة الاسترداد (12 أو 24 كلمة) ورقيًا أو معدنيًا في مكان آمن بعيدًا عن الكاميرا أو التخزين السحابي.',
          'لا تشارك عبارة الاسترداد أو المفتاح الخاص مع أي شخص أو موقع دعم مزعوم إطلاقًا.',
          'تأكد من تطابق الشبكة عند التحويل لتفادي إرسال الرصيد إلى عنوان غير مدعوم.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Hot vs. Cold Custody & Seed Phrase Hygiene',
        paragraphs: [
          'Internet-connected hot wallets suit routine small transfers, whereas offline hardware cold wallets protect significant long-term holdings from malware and phishing.'
        ],
        bullets: [
          'Record your 12/24-word recovery phrase offline—never screenshot or upload it to cloud drives.',
          'Verify receiving network compatibility before sending any transfer.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة خيارات حفظ الأصول الرقمية',
      headers: ['النوع', 'الاتصال بالإنترنت', 'التحكم بالمفاتيح', 'الأمان للتخزين الطويل'],
      rows: [
        ['محفظة باردة (Hardware)', 'معزول وقت الحفظ', 'بيدك بالكامل', 'الأعلى أمانًا'],
        ['محفظة تطبيق مستقلة (Non-Custodial)', 'متصلة (Hot)', 'بيدك بالكامل', 'جيد للمبالغ التشغيلية'],
        ['حساب منصة تداول (Custodial)', 'متصلة بالكامل', 'بيد المنصة', 'معرّض لمخاطر إغلاق أو اختراق المنصة'],
      ],
    },
    tableEn: {
      caption: 'Crypto Storage Models Compared',
      headers: ['Wallet Type', 'Connectivity', 'Key Custody', 'Long-Term Security'],
      rows: [
        ['Hardware Cold Wallet', 'Offline signing', 'Self-custody', 'Highest'],
        ['Mobile/Browser Hot Wallet', 'Online', 'Self-custody', 'Moderate (active use)'],
        ['Exchange Account', 'Online custodial', 'Platform-held', 'Counterparty risk'],
      ],
    },
    faqsAr: [
      { q: 'ماذا يحدث إذا ضاعت عبارة الاسترداد والمحفظة معًا؟', a: 'في المحافظ اللامركزية لا توجد خدمة دعم تستطيع استعادة الأموال؛ ستُفقد الأصول نهائيًا.' },
      { q: 'هل مشاركة العنوان العام (Public Address) آمنة؟', a: 'نعم، العنوان العام يشبه رقم الحساب المصرفي لاستقبال التحويلات، بعكس المفتاح الخاص السري.' },
      { q: 'ما القاعدة الشائعة: Not your keys, not your coins؟', a: 'تعني أن احتفاظك بأصولك في منصة تداول مركزية يجعلك معتمدًا على بقاء المنصة وملاءتها المالية.' },
    ],
    faqsEn: [
      { q: 'Can lost seed phrases be reset by support?', a: 'No — non-custodial crypto has zero "Forgot Password" reset.' },
      { q: 'Is sharing my public address safe?', a: 'Yes, public addresses receive funds just like an account number, whereas private keys/seed words must stay secret.' },
      { q: 'Why do security guides say "Not your keys, not your coins"?', a: 'Leaving funds on centralized exchanges exposes you to platform insolvency or withdrawal freezes.' },
    ],
    relatedLinks: [
      { labelAr: 'مخاطر الاستثمار في العملات المشفرة', labelEn: 'Crypto Investment Risks', path: '/articles/cryptocurrency-investment-risks' },
      { labelAr: 'كيف تعمل تقنية البلوكشين؟', labelEn: 'How Blockchain Works', path: '/articles/how-blockchain-works' },
      { labelAr: 'مقارنة مع تخزين سبائك الذهب', labelEn: 'Storing Physical Gold', path: '/articles/how-to-store-gold-bullion' },
    ],
    sources: CRYPTO_SOURCES,
  },
  {
    slug: 'cryptocurrency-investment-risks',
    category: 'crypto',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث الأصول الرقمية والأسواق',
    authorRoleEn: 'Digital Assets & Market Structure Unit',
    imageUrl: '/assets/goldprice/bitcoin-coin.webp',
    imageAltAr: 'مخاطر الاستثمار في العملات الرقمية والتقلبات والأمان',
    imageAltEn: 'Understanding high volatility, regulatory, and custody risks in crypto',
    titleAr: 'ما هي مخاطر الاستثمار في العملات المشفرة؟ قراءة صريحة وموضوعية',
    titleEn: 'Cryptocurrency Investment Risks: Volatility, Regulation & Custody',
    metaTitleAr: 'مخاطر الاستثمار في العملات المشفرة (التقلب والاحتيال والتنظيم) | نبض الذهب مباشر',
    metaTitleEn: 'Cryptocurrency Risks: Drawdowns, Scams & Regulatory Shifts | نبض الذهب مباشر',
    metaDescriptionAr: 'تحليل واقعي لمخاطر سوق الكريبتو: التقلبات العنيفة، فشل المشاريع الصغيرة، المخاطر التنظيمية والقانونية، والهندسة الاجتماعية.',
    metaDescriptionEn: 'Candid risk assessment of cryptocurrency investing: deep market drawdowns, smart-contract exploits, project failures, and regulatory uncertainty.',
    introAr: 'تحمل العملات الرقمية فرصًا تقنية لافتة، لكنها تقترن بدرجة مخاطر هي الأعلى تقريبًا بين فئات الأصول المتداولة. التقييم الأمين لهذه المخاطر قبل وضع أي مبلغ مالي يحميك من الوعود الوهمية بالثراء السريع.',
    introEn: 'Digital assets combine novel technology with some of the steepest volatility and operational risks in modern markets. Candid risk evaluation protects savers from hype-driven losses.',
    sectionsAr: [
      {
        h2: 'المخاطر الخمسة الأبرز في سوق الكريبتو',
        paragraphs: ['قبل التفاعل مع أي أصل رقمي، احسب هذه المحاور الخمسة:'],
        bullets: [
          '1. مخاطر التذبذب الحاد: قد تهبط حتى الأصول الكبرى بنسبة 30%–75% في أسواق الهبوط الممتدة.',
          '2. مخاطر فشل المشاريع والاحتيال (Rug Pulls) في التوكنز الوليدة قليلة القيمة والسيولة.',
          '3. المخاطر التقنية واختراقات الجسور والعقود الذكية.',
          '4. التغيرات التشريعية والضريبية التي تختلف جذريًا بين دولة وأخرى.',
          '5. عدم القابلية لعكس التحويلات الخاطئة بعد تأكيدها على الشبكة.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Five Structural Risks in Digital Assets',
        paragraphs: ['Evaluate these five risks before allocating any capital:'],
        bullets: [
          'Extreme cyclical drawdowns of 50%–80%+ even among top coins.',
          'Project abandonment and liquidity rug-pulls in speculative micro-cap tokens.',
          'Smart-contract vulnerabilities and cross-chain bridge exploits.',
          'Evolving national tax and regulatory restrictions.',
          'Irreversible blockchain transactions once broadcast.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة درجات الخطورة داخل الكريبتو',
      headers: ['الفئة', 'الخطورة التقنية والسوقية', 'ملاحظة مهمة'],
      rows: [
        ['البيتكوين وإيثيريوم', 'عالية السعر / مستقرة تقنيًا نسبيًا', 'الأعلى سيولة في القطاع'],
        ['العملات المتوسطة والصغيرة', 'مرتفعة جدًا', 'عُرضة لتقلبات حادة وانهيار سيولة'],
        ['مشاريع مجهولة بعوائد مضمونة', 'احتمال احتيال مرتفع جدًا', 'لا يوجد عائد مرتفع مضمون بدون مخاطر'],
      ],
    },
    tableEn: {
      caption: 'Risk Tier Breakdown Within Crypto',
      headers: ['Segment', 'Risk Level', 'Reality Check'],
      rows: [
        ['Large-Cap (BTC/ETH)', 'High price volatility', 'Deepest institutional liquidity'],
        ['Small-Cap Altcoins', 'Very high volatility', 'Frequent permanent -90% drawdowns'],
        ['"Guaranteed Yield" Schemes', 'Extreme fraud risk', 'Guaranteed high APY is a classic red flag'],
      ],
    },
    faqsAr: [
      { q: 'هل توجد عملات رقمية ذات أرباح مضمونة؟', a: 'لا؛ أي جهة تَعِد بعائد يومي أو شهري مضمون في الكريبتو تمارس تسويقًا مضللاً أو احتيالياً.' },
      { q: 'كيف أقلل مخاطر محفظتي؟', a: 'التزم بأموال فائضة تتحمل خسارتها نظريًا، وابتعد عن الرافعة المالية وعن الروابط والمشاريع المجهولة.' },
      { q: 'كيف تقارن المخاطرة مع الذهب؟', a: 'الذهب أكثر استقرارًا وتنوعًا تاريخيًا عبر المؤسسات، بينما الكريبتو عالي التذبذب.' },
    ],
    faqsEn: [
      { q: 'Can crypto returns ever be guaranteed?', a: 'No — any project promising guaranteed returns should be avoided immediately.' },
      { q: 'What reduces crypto risk most?', a: 'Never use leverage, stick to modest surplus allocations, and store long-term keys offline.' },
      { q: 'How does crypto compare to physical gold?', a: 'Gold serves as a lower-volatility defensive reserve, while crypto behaves as a high-beta risk asset.' },
    ],
    relatedLinks: [
      { labelAr: 'السيولة والتقلب في الكريبتو', labelEn: 'Volatility & Liquidity', path: '/articles/volatility-and-liquidity-in-crypto' },
      { labelAr: 'ما هي المحافظ الرقمية؟', labelEn: 'Crypto Wallets', path: '/articles/what-are-crypto-wallets' },
      { labelAr: 'إفصاح المخاطر المالية', labelEn: 'Risk Disclosure', path: '/risk-disclosure' },
    ],
    sources: CRYPTO_SOURCES,
  },
  {
    slug: 'understanding-crypto-market-cap',
    category: 'crypto',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث الأصول الرقمية والأسواق',
    authorRoleEn: 'Digital Assets & Market Structure Unit',
    imageUrl: '/assets/goldprice/bitcoin-coin.webp',
    imageAltAr: 'فهم القيمة السوقية Market Cap والمعروض المتداول في العملات الرقمية',
    imageAltEn: 'How Market Cap and FDV prevent unit-bias illusions in crypto pricing',
    titleAr: 'كيف تفهم القيمة السوقية (Market Cap) في العملات الرقمية؟',
    titleEn: 'Understanding Crypto Market Cap vs. Token Price (Unit Bias Explained)',
    metaTitleAr: 'فهم القيمة السوقية Market Cap والمعروض في الكريبتو | نبض الذهب مباشر',
    metaTitleEn: 'Crypto Market Cap & FDV Explained: Avoiding Unit Bias | نبض الذهب مباشر',
    metaDescriptionAr: 'لماذا لا يعني السعر الرخيص 0.01$ أن العملة "رخيصة"؟ شرح معادلة القيمة السوقية، المعروض المتداول، والتقييم الكامل المخفف FDV.',
    metaDescriptionEn: 'Learn why unit price ($0.01 vs $100) tells you nothing without Circulating Supply, Market Cap, and Fully Diluted Valuation (FDV).',
    introAr: 'أحد أكثر المفاهيم المضللة للمبتدئين هو اعتقاد أن عملة سعرها 0.05 دولار "أرخص" ولديها فرصة صعود إلى 100 دولار أسهل من عملة سعرها 3,000 دولار! المؤشر الحقيقي للحجم والتقييم هو القيمة السوقية (Market Cap)، وليس سعر الوحدة المفردة.',
    introEn: 'One of the most common analytical traps—called Unit Bias—is assuming a $0.05 token is "cheap" compared to a $3,000 coin. True market scale is measured by Market Cap, not individual unit price.',
    sectionsAr: [
      {
        h2: 'المعادلة الحقيقية: Market Cap وFDV',
        paragraphs: [
          'القيمة السوقية = السعر الحالي × المعروض المتداول حاليًا (Circulating Supply). أما التقييم الكامل المخفف (FDV) فيضرب السعر × إجمالي المعروض الأقصى المستقبلي.',
          'عملة سعرها 0.10 دولار ولكن معروضها 100 مليار وحدة قيمتها السوقية 10 مليارات دولار بالفعل!'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Market Cap vs. Fully Diluted Valuation (FDV)',
        paragraphs: [
          'Market Cap = Current Price × Circulating Supply. Fully Diluted Valuation (FDV) = Current Price × Maximum Total Supply. A $0.10 token with 100 billion coins already carries a $10 billion valuation—and heavy upcoming token unlocks if circulating share is small.'
        ],
      },
    ],
    tableAr: {
      caption: 'مثال يوضح وهم رخص السعر (Unit Bias)',
      headers: ['الأصل الافتراضي', 'سعر الوحدة', 'المعروض المتداول', 'القيمة السوقية الحقيقية'],
      rows: [
        ['مشروع أ', '$50.00', '10 ملايين', '$500 مليون'],
        ['مشروع ب', '$0.05', '100 مليار', '$5 مليارات (أكبر بـ 10 أضعاف!)'],
        ['مشروع ج (مرتفع FDV)', '$1.00', '50 مليونًا (من أصل مليار)', '$50 مليونًا حاليًا مقابل $1 مليار FDV'],
      ],
    },
    tableEn: {
      caption: 'Why Unit Price Alone Misleads',
      headers: ['Hypothetical Asset', 'Unit Price', 'Circulating Supply', 'Actual Market Cap'],
      rows: [
        ['Project A', '$50.00', '10 Million', '$500 Million'],
        ['Project B', '$0.05', '100 Billion', '$5.0 Billion (10x larger!)'],
        ['Project C (High FDV)', '$1.00', '50 Million (1B max)', '$50M Circulating vs. $1.0B FDV'],
      ],
    },
    faqsAr: [
      { q: 'ماذا يعني وجود فجوة كبيرة بين Market Cap وFDV؟', a: 'يعني أن نسبة كبيرة من التوكنز ما زالت محجوزة وقد تدخل السوق لاحقًا، مما يشكّل ضغط بيع وتخفيف محتمل.' },
      { q: 'ما فئات القيمة السوقية التقريبية؟', a: 'كبيرة Large-Cap (فوق 10 مليار$)، متوسطة Mid-Cap (1–10 مليار$)، وصغيرة Small/Micro-Cap.' },
      { q: 'أين أرى القيمة السوقية للبيتكوين وغيرها؟', a: 'في صفحة العملات الرقمية المباشرة /cryptocurrencies على GoldPulse Live.' },
    ],
    faqsEn: [
      { q: 'Why does a tiny Market Cap relative to huge FDV matter?', a: 'Low circulating float means massive upcoming token unlocks may dilute buyers later.' },
      { q: 'Does higher Market Cap reduce volatility?', a: 'Generally yes — moving a $1 trillion asset requires vastly more capital than moving a $20 million token.' },
      { q: 'Check live Market Caps on GoldPulse Live?', a: 'Visit /cryptocurrencies anytime.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار العملات الرقمية والقيمة السوقية', labelEn: 'Live Crypto Hub', path: '/cryptocurrencies' },
      { labelAr: 'التقلب والسيولة في الكريبتو', labelEn: 'Volatility & Liquidity', path: '/articles/volatility-and-liquidity-in-crypto' },
      { labelAr: 'الفرق بين Coins وTokens', labelEn: 'Coins vs. Tokens', path: '/articles/coins-vs-tokens-difference' },
    ],
    sources: CRYPTO_SOURCES,
  },
  {
    slug: 'volatility-and-liquidity-in-crypto',
    category: 'crypto',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث الأصول الرقمية والأسواق',
    authorRoleEn: 'Digital Assets & Market Structure Unit',
    imageUrl: '/assets/goldprice/bitcoin-coin.webp',
    imageAltAr: 'التقلب والسيولة وعمق دفتر الأوامر في العملات الرقمية',
    imageAltEn: 'Understanding crypto market volatility, order-book depth, and slippage',
    titleAr: 'ما معنى التقلب والسيولة في العملات الرقمية وأثرهما على الأسعار؟',
    titleEn: 'Volatility & Liquidity in Crypto Markets: Order Books & Slippage',
    metaTitleAr: 'التقلب والسيولة في الكريبتو (Order Book والانزلاق السعري) | نبض الذهب مباشر',
    metaTitleEn: 'Volatility & Liquidity in Crypto: Order Books & Slippage | نبض الذهب مباشر',
    metaDescriptionAr: 'كيف تحدد السيولة وعمق دفتر الأوامر استقرار السعر أو انزلاقه الحاد في العملات الرقمية، وكيف تتجنب الشراء في أسواق ضحلة السيولة.',
    metaDescriptionEn: 'Learn how order-book liquidity governs slippage and flash swings in crypto markets, plus practical checks before trading.',
    introAr: 'يمكن أن ترتفع عملة رقمية صغيرة 40% في ساعة وتهبط بنفس النسبة في الدقيقة التالية بسبب عامل واحد حاسم: ضعف السيولة (Low Liquidity). فهم الفرق بين التقلب والسيولة يحميك من الانزلاق السعري القاسي.',
    introEn: 'Small digital assets can surge 40% in an hour and crash just as rapidly due to thin liquidity. Distinguishing between healthy volume and shallow order books prevents painful slippage.',
    sectionsAr: [
      {
        h2: 'السيولة وعمق دفتر الأوامر (Order Book Depth)',
        paragraphs: [
          'السيولة تعني القدرة على شراء أو بيع كمية معتبرة بسرعة وبالقرب من السعر المعلن دون تحريك السوق بقوة. عندما يكون دفتر الأوامر ضحلاً (أوامر بيع وشراء قليلة على الجانبين)، فإن أمر سوق واحد متوسط يؤدي إلى انزلاق سعري كبير (Slippage) يضاعف التقلب.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'How Order-Book Depth Governs Slippage',
        paragraphs: [
          'Deep liquidity allows sizable orders to execute near the quoted midpoint with minimal price impact. Thin order books magnify routine trades into sudden price spikes and gaps.'
        ],
      },
    ],
    tableAr: {
      caption: 'مؤشرات السيولة الجيدة مقابل السيولة الضعيفة',
      headers: ['العنصر', 'سوق عالي السيولة', 'سوق ضعيف السيولة'],
      rows: [
        ['الفارق السعري (Spread)', 'ضيق للغاية', 'واسع ومكلف'],
        ['حجم التداول اليومي 24h', 'مستمر وعالٍ مقارنة بالقيمة السوقية', 'منخفض أو متقطع'],
        ['استقرار التنفيذ', 'انزلاق محدود جدًا', 'انزلاق حاد عند الطلبات المتوسطة'],
      ],
    },
    tableEn: {
      caption: 'Healthy Liquidity vs. Shallow Markets',
      headers: ['Signal', 'Deep Liquidity', 'Thin Liquidity'],
      rows: [
        ['Bid-Ask Spread', 'Very tight', 'Wide & costly'],
        ['24h Volume Consistency', 'High steady turnover', 'Sporadic spikes'],
        ['Execution Slippage', 'Minimal', 'Severe even on modest orders'],
      ],
    },
    faqsAr: [
      { q: 'ما هي أوامر الحد (Limit Orders) مقارنة بأوامر السوق؟', a: 'أمر الحد يضمن ألا تنفذ إلا بالسعر الذي تحدده أو أفضل منه، مما يحميك من الانزلاق المفاجئ في الأوقات المتقلبة.' },
      { q: 'لماذا تزيد تقلبات الكريبتو مقارنة بالفوركس؟', a: 'لأن قيمة قطاع الكريبتو الإجمالية ما زالت أصغر بكثير من سوق الفوركس المؤسسي، ولأنه يعمل 24/7 بدون حدود إيقاف تداول يومية.' },
      { q: 'هل تغني القيمة السوقية الكبيرة عن فحص السيولة؟', a: 'كلاهما يكمل الآخر؛ تفحّص دائمًا حجم التداول 24 ساعة ونسبة التغير.' },
    ],
    faqsEn: [
      { q: 'Why prefer limit orders in volatile markets?', a: 'Limit orders enforce your exact maximum buy price or minimum sell price, shielding against thin-book slippage.' },
      { q: 'Why is crypto more volatile than major Forex pairs?', a: 'Smaller total market depth, continuous 24/7 trading without circuit breakers, and higher retail leverage sensitivity.' },
      { q: 'Where can I monitor BTC & ETH liquidity metrics?', a: 'Visit /cryptocurrencies on GoldPulse Live.' },
    ],
    relatedLinks: [
      { labelAr: 'فهم القيمة السوقية (Market Cap)', labelEn: 'Understanding Market Cap', path: '/articles/understanding-crypto-market-cap' },
      { labelAr: 'مخاطر الاستثمار في الكريبتو', labelEn: 'Crypto Investment Risks', path: '/articles/cryptocurrency-investment-risks' },
      { labelAr: 'سعر البيتكوين والإيثيريوم', labelEn: 'BTC & ETH Live Markets', path: '/cryptocurrencies' },
    ],
    sources: CRYPTO_SOURCES,
  },
];
