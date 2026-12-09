import { Language } from '../types';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '../constants/languages';
import { structuredLocales } from '../locales';
import { packLookup } from '../locales/uiPack';

export type TranslationDictionary = Record<string, Partial<Record<Language, string>>>;

export const translations: TranslationDictionary = {
  // Brand & General
  appName: {
    ar: 'GoldPulse Live',
    en: 'GoldPulse Live',
    fr: 'GoldPulse Live',
    de: 'GoldPulse Live',
    es: 'GoldPulse Live',
    pt: 'GoldPulse Live',
    it: 'GoldPulse Live',
    tr: 'GoldPulse Live',
    ru: 'GoldPulse Live',
    zh: 'GoldPulse Live',
    ja: 'GoldPulse Live',
    ko: 'GoldPulse Live',
    hi: 'GoldPulse Live',
    id: 'GoldPulse Live',
  },
  appTagline: {
    ar: 'أسعار الذهب العالمية',
    en: 'Global Gold & Market Prices',
    fr: 'Prix Mondiaux de l\'Or',
    de: 'Globale Gold- und Marktpreise',
    es: 'Precios Globales del Oro',
    pt: 'Preços Globais do Ouro',
    it: 'Prezzi Globali dell\'Oro',
    tr: 'Küresel Altın Fiyatları',
    ru: 'Мировые цены на золото',
    zh: '全球黄金与市场价格',
    ja: '世界の金相場＆市場価格',
    ko: '글로벌 금 시세 및 시장 가격',
    hi: 'वैश्विक सोने की कीमतें',
    id: 'Harga Emas Global',
  },
  searchPlaceholder: {
    ar: 'ابحث عن معدن، سهم، عملة أو خبر...',
    en: 'Search metal, stock, crypto or news...',
    fr: 'Rechercher un métal, une action, une crypto ou une actualité...',
    de: 'Suche nach Metall, Aktie, Krypto oder News...',
    es: 'Buscar metal, acción, cripto o noticias...',
    pt: 'Buscar metal, ação, cripto ou notícias...',
    it: 'Cerca metallo, azione, cripto o notizie...',
    tr: 'Metal, hisse senedi, kripto veya haber arayın...',
    ru: 'Поиск металла, акций, криптовалют или новостей...',
    zh: '搜索金属、股票、加密货币或新闻...',
    ja: '貴金属、株式、暗号資産、ニュースを検索...',
    ko: '금속, 주식, 암호화폐, 뉴스 검색...',
    hi: 'धातु, स्टॉक, क्रिप्टो या समाचार खोजें...',
    id: 'Cari logam, saham, kripto, atau berita...',
  },
  dataStatus: {
    ar: 'حالة البيانات',
    en: 'Data Status',
    fr: 'État des données',
    de: 'Datenstatus',
    es: 'Estado de los datos',
    pt: 'Status dos dados',
    it: 'Stato dei dati',
    tr: 'Veri Durumu',
    ru: 'Статус данных',
    zh: '数据状态',
    ja: 'データステータス',
    ko: '데이터 상태',
    hi: 'डेटा स्थिति',
    id: 'Status Data',
  },
  liveConnection: {
    ar: 'متصل مباشر',
    en: 'Live Connected',
    fr: 'Connecté en direct',
    de: 'Live verbunden',
    es: 'Conectado en vivo',
    pt: 'Conectado ao vivo',
    it: 'Connesso dal vivo',
    tr: 'Canlı Bağlandı',
    ru: 'Прямое подключение',
    zh: '实时连接',
    ja: 'ライブ接続中',
    ko: '실시간 연결됨',
    hi: 'लाइव कनेक्टेड',
    id: 'Terhubung Langsung',
  },
  reconnecting: {
    ar: 'جارٍ إعادة الاتصال بمزودي البيانات المباشرة...',
    en: 'Reconnecting to live market data providers...',
    fr: 'Rétablissement de la connexion aux données en direct...',
    de: 'Verbindung zu Live-Marktdatenanbietern wird wiederhergestellt...',
    es: 'Reconectando con los proveedores de datos en vivo...',
    pt: 'Reconectando aos provedores de dados ao vivo...',
    it: 'Riconnessione ai fornitori di dati in tempo reale...',
    tr: 'Canlı piyasa veri sağlayıcılarına yeniden bağlanılıyor...',
    ru: 'Повторное подключение к поставщикам котировок...',
    zh: '正在重新连接实时行情数据源...',
    ja: 'ライブ相場データプロバイダーに再接続中...',
    ko: '실시간 시세 데이터 공급업체에 재연결 중...',
    hi: 'लाइव मार्केट डेटा प्रदाताओं से पुनः कनेक्ट हो रहा है...',
    id: 'Menghubungkan kembali ke penyedia data pasar langsung...',
  },
  notifications: {
    ar: 'الإشعارات',
    en: 'Notifications',
    fr: 'Notifications',
    de: 'Benachrichtigungen',
    es: 'Notificaciones',
    pt: 'Notificações',
    it: 'Notifiche',
    tr: 'Bildirimler',
    ru: 'Уведомления',
    zh: '通知',
    ja: '通知',
    ko: '알림',
    hi: 'सूचनाएं',
    id: 'Notifikasi',
  },
  viewAllNotifications: {
    ar: 'عرض جميع الإشعارات',
    en: 'View All Notifications',
    fr: 'Voir toutes les notifications',
    de: 'Alle Benachrichtigungen anzeigen',
    es: 'Ver todas las notificaciones',
    pt: 'Ver todas as notificações',
    it: 'Visualizza tutte le notifiche',
    tr: 'Tüm Bildirimleri Gör',
    ru: 'Посмотреть все уведомления',
    zh: '查看所有通知',
    ja: 'すべての通知を見る',
    ko: '모든 알림 보기',
    hi: 'सभी सूचनाएं देखें',
    id: 'Lihat Semua Notifikasi',
  },
  noNotifications: {
    ar: 'لا توجد إشعارات جديدة حالياً',
    en: 'No new notifications currently',
    fr: 'Aucune nouvelle notification pour le moment',
    de: 'Derzeit keine neuen Benachrichtigungen',
    es: 'No hay notificaciones nuevas en este momento',
    pt: 'Nenhuma nova notificação no momento',
    it: 'Nessuna nuova notifica al momento',
    tr: 'Şu anda yeni bildirim yok',
    ru: 'На данный момент новых уведомлений нет',
    zh: '目前没有新通知',
    ja: '現在新しい通知はありません',
    ko: '현재 새로운 알림이 없습니다',
    hi: 'वर्तमान में कोई नई सूचनाएं नहीं हैं',
    id: 'Tidak ada notifikasi baru saat ini',
  },
  login: {
    ar: 'تسجيل الدخول',
    en: 'Login',
    fr: 'Connexion',
    de: 'Anmelden',
    es: 'Iniciar sesión',
    pt: 'Entrar',
    it: 'Accedi',
    tr: 'Giriş Yap',
    ru: 'Войти',
    zh: '登录',
    ja: 'ログイン',
    ko: '로그인',
    hi: 'लॉगिन',
    id: 'Masuk',
  },
  register: {
    ar: 'إنشاء حساب',
    en: 'Register',
    fr: 'S\'inscrire',
    de: 'Registrieren',
    es: 'Registrarse',
    pt: 'Cadastrar',
    it: 'Registrati',
    tr: 'Kayıt Ol',
    ru: 'Регистрация',
    zh: '注册',
    ja: '新規登録',
    ko: '회원가입',
    hi: 'पंजीकरण',
    id: 'Daftar',
  },
  logout: {
    ar: 'تسجيل الخروج',
    en: 'Logout',
    fr: 'Déconnexion',
    de: 'Abmelden',
    es: 'Cerrar sesión',
    pt: 'Sair',
    it: 'Disconnetti',
    tr: 'Çıkış Yap',
    ru: 'Выйти',
    zh: '退出登录',
    ja: 'ログアウト',
    ko: '로그아웃',
    hi: 'लॉगआउट',
    id: 'Keluar',
  },
  dashboard: {
    ar: 'لوحة التحكم',
    en: 'Dashboard',
    fr: 'Tableau de bord',
    de: 'Dashboard',
    es: 'Panel de control',
    pt: 'Painel',
    it: 'Dashboard',
    tr: 'Kontrol Paneli',
    ru: 'Панель управления',
    zh: '仪表板',
    ja: 'ダッシュボード',
    ko: '대시보드',
    hi: 'डैशबोर्ड',
    id: 'Dasbor',
  },
  adminPanel: {
    ar: 'لوحة الإدارة',
    en: 'Admin Panel',
    fr: 'Panneau d\'administration',
    de: 'Admin-Panel',
    es: 'Panel de administración',
    pt: 'Painel do Administrador',
    it: 'Pannello di amministrazione',
    tr: 'Yönetici Paneli',
    ru: 'Панель администратора',
    zh: '管理面板',
    ja: '管理者パネル',
    ko: '관리자 패널',
    hi: 'एडमिन पैनल',
    id: 'Panel Admin',
  },
  accountSettings: {
    ar: 'إعدادات الحساب',
    en: 'Account Settings',
    fr: 'Paramètres du compte',
    de: 'Kontoeinstellungen',
    es: 'Configuración de cuenta',
    pt: 'Configurações da conta',
    it: 'Impostazioni account',
    tr: 'Hesap Ayarları',
    ru: 'Настройки аккаунта',
    zh: '账户设置',
    ja: 'アカウント設定',
    ko: '계정 설정',
    hi: 'खाता सेटिंग्स',
    id: 'Pengaturan Akun',
  },
  profile: {
    ar: 'الملف الشخصي',
    en: 'Profile',
    fr: 'Profil',
    de: 'Profil',
    es: 'Perfil',
    pt: 'Perfil',
    it: 'Profilo',
    tr: 'Profil',
    ru: 'Профиль',
    zh: '个人资料',
    ja: 'プロフィール',
    ko: '프로필',
    hi: 'प्रोफ़ाइल',
    id: 'Profil',
  },
  lightMode: {
    ar: 'الوضع الفاتح',
    en: 'Light Mode',
    fr: 'Mode clair',
    de: 'Heller Modus',
    es: 'Modo claro',
    pt: 'Modo claro',
    it: 'Modalità chiara',
    tr: 'Açık Mod',
    ru: 'Светлая тема',
    zh: '浅色模式',
    ja: 'ライトモード',
    ko: '라이트 모드',
    hi: 'लाइट मोड',
    id: 'Mode Terang',
  },
  darkMode: {
    ar: 'الوضع الداكن',
    en: 'Dark Mode',
    fr: 'Mode sombre',
    de: 'Dunkler Modus',
    es: 'Modo oscuro',
    pt: 'Modo escuro',
    it: 'Modalità scura',
    tr: 'Karanlık Mod',
    ru: 'Темная тема',
    zh: '深色模式',
    ja: 'ダークモード',
    ko: '다크 모드',
    hi: 'डार्क मोड',
    id: 'Mode Gelap',
  },
  language: {
    ar: 'اللغة',
    en: 'Language',
    fr: 'Langue',
    de: 'Sprache',
    es: 'Idioma',
    pt: 'Idioma',
    it: 'Lingua',
    tr: 'Dil',
    ru: 'Язык',
    zh: '语言',
    ja: '言語',
    ko: '언어',
    hi: 'भाषा',
    id: 'Bahasa',
  },

  // Common Actions
  save: { ar: 'حفظ', en: 'Save', fr: 'Enregistrer', de: 'Speichern', es: 'Guardar', pt: 'Salvar', it: 'Salva', tr: 'Kaydet', ru: 'Сохранить', zh: '保存', ja: '保存', ko: '저장', hi: 'सहेजें', id: 'Simpan' },
  cancel: { ar: 'إلغاء', en: 'Cancel', fr: 'Annuler', de: 'Abbrechen', es: 'Cancelar', pt: 'Cancelar', it: 'Annulla', tr: 'İptal', ru: 'Отмена', zh: '取消', ja: 'キャンセル', ko: '취소', hi: 'रद्द करें', id: 'Batal' },
  edit: { ar: 'تعديل', en: 'Edit', fr: 'Modifier', de: 'Bearbeiten', es: 'Editar', pt: 'Editar', it: 'Modifica', tr: 'Düzenle', ru: 'Изменить', zh: '编辑', ja: '編集', ko: '편집', hi: 'संपादित करें', id: 'Edit' },
  delete: { ar: 'حذف', en: 'Delete', fr: 'Supprimer', de: 'Löschen', es: 'Eliminar', pt: 'Excluir', it: 'Elimina', tr: 'Sil', ru: 'Удалить', zh: '删除', ja: '削除', ko: '삭제', hi: 'हटाएं', id: 'Hapus' },
  search: { ar: 'بحث', en: 'Search', fr: 'Rechercher', de: 'Suchen', es: 'Buscar', pt: 'Buscar', it: 'Cerca', tr: 'Ara', ru: 'Поиск', zh: '搜索', ja: '検索', ko: '검색', hi: 'खोजें', id: 'Cari' },
  filter: { ar: 'تصفية', en: 'Filter', fr: 'Filtrer', de: 'Filtern', es: 'Filtrar', pt: 'Filtrar', it: 'Filtra', tr: 'Filtrele', ru: 'Фильтр', zh: '筛选', ja: 'フィルター', ko: '필터', hi: 'फ़िल्टर', id: 'Filter' },
  close: { ar: 'إغلاق', en: 'Close', fr: 'Fermer', de: 'Schließen', es: 'Cerrar', pt: 'Fechar', it: 'Chiudi', tr: 'Kapat', ru: 'Закрыть', zh: '关闭', ja: '闭じる', ko: '닫기', hi: 'बंद करें', id: 'Tutup' },
  submit: { ar: 'إرسال', en: 'Submit', fr: 'Soumettre', de: 'Absenden', es: 'Enviar', pt: 'Enviar', it: 'Invia', tr: 'Gönder', ru: 'Отправить', zh: '提交', ja: '送信', ko: '제출', hi: 'सबमिट करें', id: 'Kirim' },
  back: { ar: 'رجوع', en: 'Back', fr: 'Retour', de: 'Zurück', es: 'Volver', pt: 'Voltar', it: 'Indietro', tr: 'Geri', ru: 'Назад', zh: '返回', ja: '戻る', ko: '뒤로', hi: 'वापस', id: 'Kembali' },
  next: { ar: 'التالي', en: 'Next', fr: 'Suivant', de: 'Weiter', es: 'Siguiente', pt: 'Próximo', it: 'Avanti', tr: 'İleri', ru: 'Далее', zh: '下一步', ja: '次へ', ko: '다음', hi: 'अगला', id: 'Lanjut' },
  confirm: { ar: 'تأكيد', en: 'Confirm', fr: 'Confirmer', de: 'Bestätigen', es: 'Confirmar', pt: 'Confirmar', it: 'Conferma', tr: 'Onayla', ru: 'Подтвердить', zh: '确认', ja: '確認', ko: '확인', hi: 'पुष्टि करें', id: 'Konfirmasi' },
  status: { ar: 'الحالة', en: 'Status', fr: 'Statut', de: 'Status', es: 'Estado', pt: 'Status', it: 'Stato', tr: 'Durum', ru: 'Статус', zh: '状态', ja: 'ステータス', ko: '상태', hi: 'स्थिति', id: 'Status' },
  actions: { ar: 'الإجراءات', en: 'Actions', fr: 'Actions', de: 'Aktionen', es: 'Acciones', pt: 'Ações', it: 'Azioni', tr: 'İşlemler', ru: 'Действия', zh: '操作', ja: '操作', ko: '작업', hi: 'कार्रवाई', id: 'Aksi' },
  view: { ar: 'عرض', en: 'View', fr: 'Voir', de: 'Ansehen', es: 'Ver', pt: 'Ver', it: 'Visualizza', tr: 'Görüntüle', ru: 'Просмотр', zh: '查看', ja: '表示', ko: '보기', hi: 'देखें', id: 'Lihat' },
  details: { ar: 'التفاصيل', en: 'Details', fr: 'Détails', de: 'Details', es: 'Detalles', pt: 'Detalhes', it: 'Dettagli', tr: 'Detaylar', ru: 'Детали', zh: '详情', ja: '詳細', ko: '상세정보', hi: 'विवरण', id: 'Detail' },
  active: { ar: 'نشط', en: 'Active', fr: 'Actif', de: 'Aktiv', es: 'Activo', pt: 'Ativo', it: 'Attivo', tr: 'Aktif', ru: 'Активен', zh: '活跃', ja: 'アクティブ', ko: '활성', hi: 'सक्रिय', id: 'Aktif' },
  inactive: { ar: 'غير نشط', en: 'Inactive', fr: 'Inactif', de: 'Inaktiv', es: 'Inactivo', pt: 'Inativo', it: 'Inattivo', tr: 'Pasif', ru: 'Неактивен', zh: '未激活', ja: '非アクティブ', ko: '비활성', hi: 'निष्क्रिय', id: 'Nonaktif' },
  loading: { ar: 'جاري التحميل...', en: 'Loading...', fr: 'Chargement...', de: 'Laden...', es: 'Cargando...', pt: 'Carregando...', it: 'Caricamento...', tr: 'Yükleniyor...', ru: 'Загрузка...', zh: '加载中...', ja: '読み込み中...', ko: '로딩 중...', hi: 'लोड हो रहा है...', id: 'Memuat...' },
  success: { ar: 'تم بنجاح', en: 'Success', fr: 'Succès', de: 'Erfolg', es: 'Éxito', pt: 'Sucesso', it: 'Successo', tr: 'Başarılı', ru: 'Успешно', zh: '成功', ja: '成功', ko: '성공', hi: 'सफलता', id: 'Sukses' },
  error: { ar: 'حدث خطأ', en: 'An error occurred', fr: 'Une erreur est survenue', de: 'Ein Fehler ist aufgetreten', es: 'Ocurrió un error', pt: 'Ocorreu um erro', it: 'Si è verificato un errore', tr: 'Bir hata oluştu', ru: 'Произошла ошибка', zh: '发生错误', ja: 'エラーが発生しました', ko: '오류가 발생했습니다', hi: 'त्रुटि हुई', id: 'Terjadi Kesalahan' },
  copy: { ar: 'نسخ', en: 'Copy', fr: 'Copier', de: 'Kopieren', es: 'Copiar', pt: 'Copiar', it: 'Copia', tr: 'Kopyala', ru: 'Копировать', zh: '复制', ja: 'コピー', ko: '복사', hi: 'कॉपी करें', id: 'Salin' },
  copied: { ar: 'تم النسخ!', en: 'Copied!', fr: 'Copié !', de: 'Kopiert!', es: '¡Copiado!', pt: 'Copiado!', it: 'Copiato!', tr: 'Kopyalandı!', ru: 'Скопировано!', zh: '已复制！', ja: 'コピー完了！', ko: '복사됨!', hi: 'कॉपी किया गया!', id: 'Tersalin!' },
  share: { ar: 'مشاركة', en: 'Share', fr: 'Partager', de: 'Teilen', es: 'Compartir', pt: 'Compartilhar', it: 'Condividi', tr: 'Paylaş', ru: 'Поделиться', zh: '分享', ja: '共有', ko: '공유', hi: 'शेयर करें', id: 'Bagikan' },

  // Nav Tabs
  home: { ar: 'الرئيسية', en: 'Home', fr: 'Accueil', de: 'Startseite', es: 'Inicio', pt: 'Início', it: 'Home', tr: 'Ana Sayfa', ru: 'Главная', zh: '首页', ja: 'ホーム', ko: '홈', hi: 'होम', id: 'Beranda' },
  prices: { ar: 'الأسعار والأسواق', en: 'Prices & Markets', fr: 'Prix et Marchés', de: 'Preise & Märkte', es: 'Precios y Mercados', pt: 'Preços e Mercados', it: 'Prezzi e Mercati', tr: 'Fiyatlar ve Piyasalar', ru: 'Цены и Рынки', zh: '价格与市场', ja: '価格＆市場', ko: '시세 & 시장', hi: 'मूल्य और बाजार', id: 'Harga & Pasar' },
  egyptGold: { ar: 'ذهب مصر 🇪🇬', en: 'Egypt Gold 🇪🇬', fr: 'Or Égypte 🇪🇬', de: 'Ägypten Gold 🇪🇬', es: 'Oro Egipto 🇪🇬', pt: 'Ouro Egito 🇪🇬', it: 'Oro Egitto 🇪🇬', tr: 'Mısır Altını 🇪🇬', ru: 'Золото Египта 🇪🇬', zh: '埃及黄金 🇪🇬', ja: 'エジプトゴールド 🇪🇬', ko: '이집트 골드 🇪🇬', hi: 'मिस्र सोना 🇪🇬', id: 'Emas Mesir 🇪🇬' },
  technicalAnalysis: { ar: 'التحليل الفني', en: 'Technical Analysis', fr: 'Analyse Technique', de: 'Technische Analyse', es: 'Análisis Técnico', pt: 'Análise Técnica', it: 'Analisi Tecnica', tr: 'Teknik Analiz', ru: 'Технический анализ', zh: '技术分析', ja: 'テクニカル分析', ko: '기술적 분석', hi: 'तकनीकी विश्लेषण', id: 'Analisis Teknikal' },
  academy: { ar: 'الأكاديمية', en: 'Academy', fr: 'Académie', de: 'Akademie', es: 'Academia', pt: 'Academia', it: 'Accademia', tr: 'Akademi', ru: 'Академия', zh: '学院', ja: 'アカデミー', ko: '아카데미', hi: 'अकादमी', id: 'Akademi' },
  signals: { ar: 'التوصيات والإشارات', en: 'Trading Signals', fr: 'Signaux de Trading', de: 'Handelssignale', es: 'Señales de Trading', pt: 'Sinais de Trading', it: 'Segnali di Trading', tr: 'Ticaret Sinyalleri', ru: 'Торговые сигналы', zh: '交易信号', ja: '取引シグナル', ko: '트레이딩 시그널', hi: 'ट्रेडिंग संकेत', id: 'Sinyal Trading' },
  tools: { ar: 'أدوات وحاسبات', en: 'Tools & Calculators', fr: 'Outils et Calculateurs', de: 'Tools & Rechner', es: 'Herramientas y Calculadoras', pt: 'Ferramentas e Calculadoras', it: 'Strumenti e Calcolatori', tr: 'Araçlar ve Hesaplayıcılar', ru: 'Инструменты и калькуляторы', zh: '工具与计算器', ja: 'ツール＆計算機', ko: '도구 & 계산기', hi: 'उपकरण और कैलकुलेटर', id: 'Alat & Kalkulator' },
  explore: { ar: 'استكشف', en: 'Explore', fr: 'Explorer', de: 'Entdecken', es: 'Explorar', pt: 'Explorar', it: 'Esplora', tr: 'Keşfet', ru: 'Обзор', zh: '探索', ja: '探索', ko: '탐색', hi: 'एक्सप्लोर करें', id: 'Jelajahi' },
  affiliate: { ar: 'التسويق بالعمولة', en: 'Affiliate Program', fr: 'Programme d\'affiliation', de: 'Partnerprogramm', es: 'Programa de Afiliados', pt: 'Programa de Afiliados', it: 'Programma di Affiliazione', tr: 'Ortaklık Programı', ru: 'Партнерская программа', zh: '联盟计划', ja: 'アフィリエイト', ko: '제휴 프로그램', hi: 'एफिलिएट प्रोग्राम', id: 'Program Afiliasi' },
  chat: { ar: 'غرفة التداول', en: 'Chat Room', fr: 'Salon de discussion', de: 'Chatroom', es: 'Sala de Chat', pt: 'Sala de Chat', it: 'Stanza di Chat', tr: 'Sohbet Odası', ru: 'Трейдинг-чат', zh: '聊天室', ja: 'チャットルーム', ko: '채팅방', hi: 'चैट रूम', id: 'Ruang Obrolan' },
  buyTokens: { ar: 'شراء توكنز (Buy Tokens)', en: 'Buy Tokens', fr: 'Acheter des Jetons', de: 'Tokens Kaufen', es: 'Comprar Tokens', pt: 'Comprar Tokens', it: 'Acquista Token', tr: 'Jeton Satın Al', ru: 'Купить токены', zh: '购买代币', ja: 'トークン購入', ko: '토큰 구매', hi: 'टोकन खरीदें', id: 'Beli Token' },

  // Hero Section
  heroSubtitle: {
    ar: 'منصة الذهب والتداول الأولى في الشرق الأوسط ⚡',
    en: 'The Premier Gold & Trading Platform in MENA ⚡',
    fr: 'La première plateforme d\'or et de trading au Moyen-Orient ⚡',
    de: 'Die führende Gold- & Handelsplattform in MENA ⚡',
    es: 'La plataforma principal de oro y trading en MENA ⚡',
    pt: 'A principal plataforma de ouro e trading no MENA ⚡',
    it: 'La principale piattaforma per oro e trading in MENA ⚡',
    tr: 'MENA Bölgesinin Lider Altın ve Ticaret Platformu ⚡',
    ru: 'Ведущая платформа для торговли золотом в MENA ⚡',
    zh: '中东和北非第一大黄金与交易平台 ⚡',
    ja: 'MENA地域最大のゴールド＆トレードプラットフォーム ⚡',
    ko: 'MENA 최고의 골드 & 트레이딩 플랫폼 ⚡',
    hi: 'MENA में प्रमुख गोल्ड और ट्रेडिंग प्लेटफॉर्म ⚡',
    id: 'Platform Emas & Trading Utama di MENA ⚡',
  },
  heroTitle: {
    ar: 'نبض الأسواق في لحظة وصناعة قراراتك بثقة',
    en: 'Real-time Market Pulse for Confident Trading',
    fr: 'Le pouls des marchés en temps réel pour des décisions éclairées',
    de: 'Echtzeit-Marktpuls für selbstbewusste Handelsentscheidungen',
    es: 'El pulso del mercado en tiempo real para operar con confianza',
    pt: 'O pulso do mercado em tempo real para negociar com confiança',
    it: 'Il battito del mercato in tempo reale per decisioni sicure',
    tr: 'Güvenli Ticaret İçin Anlık Piyasa Nabzı',
    ru: 'Пульс рынка в реальном времени для уверенной торговли',
    zh: '实时市场脉搏，助力自信交易',
    ja: '確実な取引のためのリアルタイム市場パルス',
    ko: '자신감 있는 트레이딩을 위한 실시간 시장 맥박',
    hi: 'आत्मविश्वास से ट्रेडिंग के लिए रीयल-टाइम मार्केट पल्स',
    id: 'Denyut Pasar Real-time untuk Trading Percaya Diri',
  },

  // Chart AI Analyst & Tokens
  aiAnalystTitle: {
    ar: 'محلل الشارت بالذكاء الاصطناعي GoldPulse Live AI',
    en: 'GoldPulse Live AI Chart Analyst',
    fr: 'Analyseur de Graphique IA GoldPulse Live',
    de: 'GoldPulse Live AI Chart Analyst',
    es: 'Analizador de Gráficos IA GoldPulse Live',
    pt: 'Analisador de Gráficos IA GoldPulse Live',
    it: 'Analizzatore di Grafici IA GoldPulse Live',
    tr: 'GoldPulse Live Yapay Zeka Grafik Analisti',
    ru: 'ИИ-аналитик графиков GoldPulse Live',
    zh: 'GoldPulse Live AI 图表分析师',
    ja: 'GoldPulse Live AI チャートアナリスト',
    ko: 'GoldPulse Live AI 차트 분석기',
    hi: 'GoldPulse Live AI चार्ट विश्लेषक',
    id: 'Analis Grafik AI GoldPulse Live',
  },
  aiAnalystSubtitle: {
    ar: 'ارفع صورة الشارت واحصل على تحليل احترافي كامل، نقاط الدخول، وقف الخسارة، والأهداف فوراً',
    en: 'Upload chart screenshot and get full SMC/ICT analysis, entry, stop loss, and targets instantly',
    fr: 'Téléchargez une capture de graphique et obtenez instantanément une analyse complète SMC/ICT',
    de: 'Laden Sie einen Chart-Screenshot hoch und erhalten Sie sofort eine vollständige SMC/ICT-Analyse',
    es: 'Suba una captura de pantalla del gráfico y obtenga un análisis SMC/ICT completo al instante',
    pt: 'Envie uma captura do gráfico e obtenha uma análise SMC/ICT completa instantaneamente',
    it: 'Carica uno screenshot del grafico e ottieni un\'analisi SMC/ICT completa all\'istante',
    tr: 'Grafik ekran görüntüsünü yükleyin ve anında eksiksiz SMC/ICT analizi alın',
    ru: 'Загрузите скриншот графика и мгновенно получите полный SMC/ICT-анализ',
    zh: '上传图表截图，立即获得完整 SMC/ICT 分析、进场点、止损与目标',
    ja: 'チャートのスクリーンショットをアップロードして、即座にSMC/ICT分析を取得',
    ko: '차트 캡처를 업로드하고 즉시 완전한 SMC/ICT 분석, 진입가, 손절가, 목표가를 확인하세요',
    hi: 'चार्ट का स्क्रीनशॉट अपलोड करें और तुरंत पूर्ण SMC/ICT विश्लेषण, एंट्री और स्टॉप लॉस प्राप्त करें',
    id: 'Unggah tangkapan layar grafik dan dapatkan analisis SMC/ICT lengkap secara instan',
  },
  uploadChart: {
    ar: 'رفع صورة الشارت',
    en: 'Upload Chart Image',
    fr: 'Télécharger le graphique',
    de: 'Chart-Bild hochladen',
    es: 'Subir imagen del gráfico',
    pt: 'Enviar imagem do gráfico',
    it: 'Carica immagine del grafico',
    tr: 'Grafik Resmi Yükle',
    ru: 'Загрузить изображение графика',
    zh: '上传图表图片',
    ja: 'チャート画像をアップロード',
    ko: '차트 이미지 업로드',
    hi: 'चार्ट छवि अपलोड करें',
    id: 'Unggah Gambar Grafik',
  },
  tokensRemaining: {
    ar: 'رصيد التوكنز المتبقي',
    en: 'Remaining AI Tokens Balance',
    fr: 'Solde de jetons IA restants',
    de: 'Verbleibende KI-Tokens',
    es: 'Saldo de Tokens IA restantes',
    pt: 'Saldo de Tokens de IA restantes',
    it: 'Saldo Token IA rimanenti',
    tr: 'Kalan Yapay Zeka Jeton Biyesi',
    ru: 'Остаток ИИ-токенов',
    zh: '剩余 AI 代币余额',
    ja: '残りAIトークン残高',
    ko: '남은 AI 토큰 잔액',
    hi: 'शेष AI टोकन बैलेंस',
    id: 'Sisa Saldo Token AI',
  },

  // Trading Signals Section
  signalsBadge: {
    ar: 'إشارات الذكاء الاصطناعي ⚡',
    en: 'AI Trading Signals ⚡',
    fr: 'Signaux de Trading IA ⚡',
    de: 'KI-Handelssignale ⚡',
    es: 'Señales de Trading IA ⚡',
    pt: 'Sinais de Trading IA ⚡',
    it: 'Segnali di Trading IA ⚡',
    tr: 'Yapay Zeka Ticaret Sinyalleri ⚡',
    ru: 'Торговые сигналы ИИ ⚡',
    zh: 'AI 交易信号 ⚡',
    ja: 'AIトレードシグナル ⚡',
    ko: 'AI 트레이딩 시그널 ⚡',
    hi: 'AI ट्रेडिंग संकेत ⚡',
    id: 'Sinyal Trading AI ⚡',
  },
  entryPoint: { ar: 'نقطة الدخول', en: 'Entry Point', fr: 'Point d\'entrée', de: 'Einstiegspunkt', es: 'Punto de entrada', pt: 'Ponto de entrada', it: 'Punto di ingresso', tr: 'Giriş Noktası', ru: 'Точка входа', zh: '进场点', ja: 'エントリーポイント', ko: '진입가', hi: 'एंट्री पॉइंट', id: 'Titik Masuk' },
  stopLoss: { ar: 'إيقاف الخسارة', en: 'Stop Loss', fr: 'Stop Loss', de: 'Stop Loss', es: 'Stop Loss', pt: 'Stop Loss', it: 'Stop Loss', tr: 'Zarar Kes (SL)', ru: 'Стоп-лосс', zh: '止损', ja: 'ストップロス', ko: '손절가', hi: 'स्टॉप लॉस', id: 'Stop Loss' },
  takeProfit: { ar: 'جني الأرباح', en: 'Take Profit', fr: 'Take Profit', de: 'Take Profit', es: 'Take Profit', pt: 'Take Profit', it: 'Take Profit', tr: 'Kâr Al (TP)', ru: 'Тейк-профит', zh: '止盈', ja: 'テイクプロフィット', ko: '익절가', hi: 'टेक प्रॉफिट', id: 'Take Profit' },
  timeframe: { ar: 'الإطار الزمني', en: 'Timeframe', fr: 'Unité de temps', de: 'Zeitrahmen', es: 'Marco temporal', pt: 'Timeframe', it: 'Timeframe', tr: 'Zaman Dilimi', ru: 'Таймфрейм', zh: '时间周期', ja: 'タイムフレーム', ko: '타임프레임', hi: 'टाइमफ्रेम', id: 'Kerangka Waktu' },
  accuracyRate: { ar: 'نسبة الدقة', en: 'Accuracy Rate', fr: 'Taux de précision', de: 'Genauigkeit', es: 'Tasa de precisión', pt: 'Taxa de precisão', it: 'Tasso di accuratezza', tr: 'Doğruluk Oranı', ru: 'Точность', zh: '准确率', ja: '勝率・精度', ko: '정확도', hi: 'सटीकता दर', id: 'Tingkat Akurasi' },

  // Egypt Gold Section
  egyptGoldTitle: {
    ar: 'أسعار الذهب المباشرة في جمهورية مصر العربية',
    en: 'Live Gold Prices in Egypt (EGP)',
    fr: 'Prix de l\'or en direct en Égypte (EGP)',
    de: 'Live-Goldpreise in Ägypten (EGP)',
    es: 'Precios del oro en vivo en Egipto (EGP)',
    pt: 'Preços do ouro ao vivo no Egito (EGP)',
    it: 'Prezzi dell\'oro dal vivo in Egitto (EGP)',
    tr: 'Mısır Canlı Altın Fiyatları (EGP)',
    ru: 'Цены на золото в Египте в реальном времени (EGP)',
    zh: '埃及实时黄金价格 (EGP)',
    ja: 'エジプトリアルタイム金相場 (EGP)',
    ko: '이집트 실시간 금 시세 (EGP)',
    hi: 'मिस्र में लाइव सोने की कीमतें (EGP)',
    id: 'Harga Emas Langsung di Mesir (EGP)',
  },

  // Footer & Disclaimer
  footerAbout: {
    ar: 'GoldPulse Live هي المنصة العالمية المتقدمة لمتابعة أسعار الذهب والمعادن والعملات والأسواق المالية لحظة بلحظة.',
    en: 'GoldPulse Live is the premier global financial platform for tracking real-time gold prices, metals, forex, and markets.',
    fr: 'GoldPulse Live est la première plateforme financière mondiale pour le suivi en temps réel des prix de l\'or, des métaux, du forex et des marchés.',
    de: 'GoldPulse Live ist die führende globale Finanzplattform zur Echtzeit-Verfolgung von Goldpreisen, Metallen, Devisen und Märkten.',
    es: 'GoldPulse Live es la plataforma financiera global líder para el seguimiento en tiempo real de los precios del oro, metales, divisas y mercados.',
    pt: 'GoldPulse Live é a principal plataforma financeira global para acompanhar em tempo real os preços do ouro, metais, forex e mercados.',
    it: 'GoldPulse Live è la principale piattaforma finanziaria globale per seguire in tempo reale i prezzi dell\'oro, dei metalli, del forex e dei mercati.',
    tr: 'GoldPulse Live, altın, metal, döviz ve piyasa fiyatlarını gerçek zamanlı takip etmek için lider küresel finans platformudur.',
    ru: 'GoldPulse Live — ведущая мировая финансовая платформа для отслеживания цен на золото, металлы, валюту и рынки в реальном времени.',
    zh: 'GoldPulse Live 是全球领先的金融平台，实时追踪黄金、金属、外汇和市场价格。',
    ja: 'GoldPulse Liveは、金相場、貴金属、為替、市場価格をリアルタイムで追跡するための世界屈指の金融プラットフォームです。',
    ko: 'GoldPulse Live는 실시간 금 시세, 금속, 외환 및 시장 가격을 추적하는 최고의 글로벌 금융 플랫폼입니다.',
    hi: 'GoldPulse Live वास्तविक समय में सोने की कीमतों, धातुओं, विदेशी मुद्रा और बाजारों पर नज़र रखने के लिए अग्रणी वैश्विक वित्तीय मंच है।',
    id: 'GoldPulse Live adalah platform keuangan global utama untuk memantau harga emas, logam, forex, dan pasar secara real-time.',
  },
  quickLinks: { ar: 'روابط سريعة', en: 'Quick Links', fr: 'Liens rapides', de: 'Schnelllinks', es: 'Enlaces rápidos', pt: 'Links rápidos', it: 'Link rapidi', tr: 'Hızlı Bağlantılar', ru: 'Быстрые ссылки', zh: '快速链接', ja: 'クイックリンク', ko: '빠른 링크', hi: 'त्वरित लिंक', id: 'Tautan Cepat' },
  legalDisclaimer: {
    ar: 'إخلاء المسؤولية القانونية: جميع البيانات والأسعار الواردة بالمنصة هي للأغراض الاسترشادية والتعليمية فقط وليست توصية مالية مباشرة للشراء أو البيع.',
    en: 'Legal Disclaimer: All market data and prices are for informational and educational purposes only and do not constitute financial advice.',
    fr: 'Avertissement légal : Toutes les données sont fournies à titre informatif et éducatif uniquement et ne constituent pas un conseil financier.',
    de: 'Haftungsausschluss: Alle Marktdaten dienen nur zu Informations- und Bildungszwecken und stellen keine Finanzberatung dar.',
    es: 'Aviso legal: Todos los datos del mercado son solo para fines informativos y educativos y no constituyen asesoramiento financiero.',
    pt: 'Aviso legal: Todos os dados de mercado são apenas para fins informativos e educacionais e não constituem consultoria financeira.',
    it: 'Esclusione di responsabilità: Tutti i dati sono solo a scopo informativo ed educativo e non costituiscono consulenza finanziaria.',
    tr: 'Yasal Uyarı: Tüm piyasa verileri yalnızca bilgilendirme ve eğitim amaçlıdır, finansal tavsiye niteliği taşımaz.',
    ru: 'Отказ от ответственности: Все рыночные данные предназначены исключительно для ознакомительных целей и не являются финансовой рекомендацией.',
    zh: '法律免责声明：所有市场数据与价格仅供参考和教育用途，不构成任何直接的金融买卖建议。',
    ja: '免責事項: すべての市場データは情報提供および教育目的のみであり、財務アドバイスを構成するものではありません。',
    ko: '법적 고지: 모든 시장 데이터는 정보 및 교육 목적으로만 제공되며 재정적 조언을 구성하지 않습니다.',
    hi: 'कानूनी अस्वीकरण: सभी बाजार डेटा केवल सूचनात्मक और शैक्षिक उद्देश्यों के लिए हैं और वित्तीय सलाह का गठन नहीं करते हैं।',
    id: 'Penafian Hukum: Semua data pasar hanya untuk tujuan informasi dan pendidikan dan bukan merupakan nasihat keuangan.',
  },
  copyright: {
    ar: 'جميع الحقوق محفوظة © GoldPulse Live',
    en: 'All Rights Reserved © GoldPulse Live',
    fr: 'Tous droits réservés © GoldPulse Live',
    de: 'Alle Rechte vorbehalten © GoldPulse Live',
    es: 'Todos los derechos reservados © GoldPulse Live',
    pt: 'Todos os direitos reservados © GoldPulse Live',
    it: 'Tutti i diritti riservati © GoldPulse Live',
    tr: 'Tüm Hakları Saklıdır © GoldPulse Live',
    ru: 'Все права защищены © GoldPulse Live',
    zh: '版权所有 © GoldPulse Live',
    ja: 'All Rights Reserved © GoldPulse Live',
    ko: 'All Rights Reserved © GoldPulse Live',
    hi: 'सर्वाधिकार सुरक्षित © GoldPulse Live',
    id: 'Hak Cipta Dilindungi © GoldPulse Live',
  },

  // Navigation & Dropdown Extra
  exploreSections: { ar: 'أقسام واستكشاف المنصة', en: 'Platform Sections & Exploration' },
  allNewsSections: { ar: 'جميع أقسام الأخبار والتحليلات العاجلة', en: 'All Urgent News & Analysis Sections' },
  mainNewsPage: { ar: 'صفحة الأخبار الرئيسية', en: 'Main News Hub' },
  allNews: { ar: 'الكل (جميع الأخبار)', en: 'All (All News)' },
  platformMenu: { ar: 'قائمة أقسام المنصة', en: 'Platform Menu' },
  mainSections: { ar: 'الأقسام الرئيسية', en: 'Main Sections' },
  exploreMore: { ar: 'استكشف المزيد', en: 'Explore More' },

  // Hero & CTAs
  subscribeNow: { ar: 'اشترك الآن', en: 'Subscribe Now' },
  chatWithAssistant: { ar: 'تحدث مع المساعد', en: 'Chat with AI Assistant' },
  aiAnalystButton: { ar: 'محلل الشارت الذكي', en: 'AI Chart Analyst' },

  // Markets & Asset Cards
  allMarkets: { ar: 'الكل', en: 'All' },
  metalsAndBullion: { ar: 'الذهب والسبائك', en: 'Gold & Bullion' },
  forexPairs: { ar: 'الفوركس', en: 'Forex' },
  cryptoAssets: { ar: 'العملات الرقمية', en: 'Crypto' },
  globalStocks: { ar: 'الأسهم العالمية', en: 'Global Stocks' },
  buyPrice: { ar: 'سعر الشراء', en: 'Buy Price' },
  sellPrice: { ar: 'سعر البيع', en: 'Sell Price' },
  goldOunce: { ar: 'أونصة الذهب', en: 'Gold Ounce' },
  change24h: { ar: 'تغير 24 ساعة', en: '24h Change' },
  chart: { ar: 'الرسم البياني', en: 'Chart' },
  moreDetails: { ar: 'تفاصيل أكثر', en: 'More Details' },

  // Signals
  liveTrades: { ar: 'الصفقات المباشرة', en: 'Live Trades' },
  buy: { ar: 'شراء', en: 'BUY' },
  sell: { ar: 'بيع', en: 'SELL' },
  target1: { ar: 'الهدف 1', en: 'Target 1' },
  target2: { ar: 'الهدف 2', en: 'Target 2' },
  successRate: { ar: 'نسبة النجاح', en: 'Success Rate' },
  getVipSignals: { ar: 'احصل على جميع الإشارات VIP', en: 'Get All VIP Signals' },

  // Tools & Calculators
  smartTradingTools: { ar: 'أدوات التداول والحاسبات الذكية', en: 'Smart Trading Tools & Calculators' },
  openToolNow: { ar: 'افتح الأداة الآن', en: 'Open Tool Now' },
  lotCalculator: { ar: 'حاسبة اللوت', en: 'Lot Size Calculator' },
  pipCalculator: { ar: 'حاسبة النقاط PIP', en: 'PIP Calculator' },
  compoundInterestCalculator: { ar: 'حاسبة الفائدة المركبة', en: 'Compound Interest Calculator' },
  goldCurrencyConverter: { ar: 'محول العملات والذهب', en: 'Gold & Currency Converter' },
  goldProfitCalculator: { ar: 'حاسبة أرباح الذهب', en: 'Gold Profit Calculator' },

  // Footer Titles
  toolsAndServices: { ar: 'الأدوات والخدمات', en: 'Tools & Services' },
  academyAndLearning: { ar: 'الأكاديمية والتعلم', en: 'Academy & Learning' },
  communityAndSupport: { ar: 'المجتمع والدعم', en: 'Community & Support' },

  // Chat & Misc
  typeYourMessage: { ar: 'اكتب رسالتك هنا...', en: 'Type your message here...' },
  onlineMembers: { ar: ' الأعضاء المتواجدين الآن', en: ' Online Members' },
  readMore: { ar: 'اقرأ المزيد', en: 'Read More' },
  minRead: { ar: 'دقائق قراءة', en: 'min read' },
  allNewsAndAnalysis: { ar: 'جميع الأخبار والتحليلات', en: 'All News & Analysis' },
  views: { ar: 'مشاهدة', en: 'Views' },
  recentSearches: { ar: 'عمليات البحث الأخيرة', en: 'Recent Searches' },
  noResultsFound: { ar: 'لم يتم العثور على نتائج متطابقة', en: 'No matching results found' },
  liveChart: { ar: 'الرسم البياني المباشر', en: 'Live Chart' },
  relatedNews: { ar: 'الأخبار ذات الصلة', en: 'Related News' },
  profitCalculator: { ar: 'حاسبة الأرباح', en: 'Profit Calculator' },
  marketInfo: { ar: 'معلومات السوق', en: 'Market Information' },
  karat24: { ar: 'عيار 24', en: '24 Karat' },
  karat21: { ar: 'عيار 21', en: '21 Karat' },
  karat18: { ar: 'عيار 18', en: '18 Karat' },
  karat14: { ar: 'عيار 14', en: '14 Karat' },
  egyptianPound: { ar: 'الجنيه الذهب', en: 'Gold Sovereign' },
  goldBar: { ar: 'سبايك الذهب', en: 'Gold Bullion Bars' },

  // Header & Search
  markAllRead: { ar: 'تحديد الكل كمرئي', en: 'Mark All as Read' },
  quickSearchPlaceholder: { ar: 'ابحث عن الذهب، الفوركس، الأسهم، التوصيات... (Ctrl+K)', en: 'Search gold, forex, stocks, signals... (Ctrl+K)' },
  quickSearch: { ar: 'البحث السريع', en: 'Quick Search' },
  backToSite: { ar: 'العودة للموقع الرئيسي', en: 'Back to Main Site' },
  myDashboard: { ar: 'لوحة التحكم', en: 'My Dashboard' },

  // Buy AI Tokens Page & Packages
  buyTokensTitle: { ar: 'باقات توكنز الذكاء الاصطناعي (Buy AI Tokens)', en: 'Buy AI Tokens Packages' },
  buyTokensSubtitle: { ar: 'شحن رصيد التوكنز للتحليل الفني الذكي وقراءة الشارت الفوري', en: 'Recharge your AI tokens balance for instant smart technical chart analysis' },
  packageStarter: { ar: 'Starter', en: 'Starter' },
  packageBasic: { ar: 'Basic', en: 'Basic' },
  packageGold: { ar: 'Gold ⭐ (Most Popular)', en: 'Gold ⭐ (Most Popular)' },
  packageVip: { ar: 'VIP', en: 'VIP' },
  packageRoyal: { ar: 'Royal', en: 'Royal' },
  aiTokensCount: { ar: '{count} AI Tokens', en: '{count} AI Tokens' },
  buyPackageNow: { ar: 'شراء الباقة الآن', en: 'Buy Package Now' },

  // Dashboard Tabs
  overviewTab: { ar: 'نظرة عامة', en: 'Overview' },
  membershipsTab: { ar: 'العضويات والاشتراكات', en: 'Memberships & Plans' },
  buyTokensTab: { ar: 'شراء توكنز', en: 'Buy Tokens' },
  signalsTab: { ar: 'التوصيات والإشارات', en: 'Signals & Trades' },
  communityTab: { ar: 'المجتمع والمنشورات', en: 'Community' },
  notificationsTab: { ar: 'الإشعارات', en: 'Notifications' },
  profileTab: { ar: 'الملف الشخصي', en: 'Profile' },
  supportTab: { ar: 'الدعم الفني والخدمة', en: 'Technical Support' },
  adminTab: { ar: 'لوحة الإدارة CMS', en: 'CMS Admin Portal' },

  // Risk Disclaimer & Modals
  riskDisclaimerText: {
    ar: 'إخلاء المسؤولية: التداول في الأسواق المالية ينطوي على مخاطر عالية. جميع المعلومات والتحليلات هي لأغراض تعليمية واستسترشادية فقط.',
    en: 'Risk Disclaimer: Trading financial instruments involves high risk. All information and analysis are for educational and informational purposes only.'
  },
  // Social Media Manager
  followUs: { ar: 'تابعنا', en: 'Follow Us' },
  socialMediaManager: { ar: 'إدارة صفحات السوشيال ميديا', en: 'Social Media Manager' },
  socialMediaSubtitle: { ar: 'إدارة وتعديل جميع منصات التواصل الاجتماعي ومزامنتها فورياً', en: 'Manage and sync all social media platforms in real-time' },
  addPlatform: { ar: 'إضافة منصة جديدة', en: 'Add New Platform' },
  editPlatform: { ar: 'تعديل المنصة', en: 'Edit Platform' },
  platformName: { ar: 'اسم المنصة', en: 'Platform Name' },
  platformUsername: { ar: 'اسم المستخدم', en: 'Username' },
  platformUrl: { ar: 'رابط الصفحة الكامل', en: 'Full URL' },
  platformIcon: { ar: 'الأيقونة الرسمية', en: 'Official Icon' },
  activeStatus: { ar: 'نشط (ظاهر)', en: 'Active' },
  hiddenStatus: { ar: 'مخفي', en: 'Hidden' },
  sortOrder: { ar: 'ترتيب الظهور', en: 'Sort Order' },

  confirmAction: { ar: 'هل أنت متأكد من تنفيذ هذا الإجراء؟', en: 'Are you sure you want to proceed with this action?' },
  logoutConfirm: { ar: 'تم تسجيل الخروج بنجاح', en: 'Logged out successfully' },

  // Additional Nav, Hero & Stats Keys
  academyTitle: { ar: 'أكاديمية GoldPulse Live التعليمية', en: 'GoldPulse Live Educational Academy' },
  academySubtitle: { ar: 'دورات واستراتيجيات احترافية للتداول والتحليل المالي', en: 'Professional courses and trading strategies for financial analysis' },
  adminDashboard: { ar: 'لوحة التحكم الإدارية', en: 'Admin Dashboard' },
  aiSignal: { ar: 'إشارة توصية ذكاء اصطناعي', en: 'AI Signal' },
  backToHome: { ar: 'العودة للرئيسية', en: 'Back to Home' },
  bullishBuy: { ar: 'شراء صاعد (Bullish Buy)', en: 'Bullish Buy' },
  community: { ar: 'مجتمع المتداولين', en: 'Traders Community' },
  contact: { ar: 'تواصل معنا', en: 'Contact Us' },
  exploreArticles: { ar: 'استكشف مقالات الأكاديمية', en: 'Explore Academy Articles' },
  feat1Title: { ar: 'تحليل شارت فوري بالذكاء الاصطناعي', en: 'Instant AI Chart Analysis' },
  feat1Desc: { ar: 'قراءة النماذج الفنية وتحديد مناطق العرض والطلب بدقة فائقة', en: 'Pattern recognition and precise supply/demand area detection' },
  feat2Title: { ar: 'أسعار الذهب والعملات المباشرة', en: 'Live Gold & Currency Rates' },
  feat2Desc: { ar: 'تحديثات لحظية بدون تأخير للبورصة العالمية والصاغة المصرية', en: 'Real-time updates without delay for global exchanges and Egypt market' },
  feat3Title: { ar: 'توصيات وإشارات تداول عالية الدقة', en: 'High Accuracy Trading Signals' },
  feat3Desc: { ar: 'إشارات خوارزمية مدعومة بنقاط دخول وأهداف محددة', en: 'Algorithmic signals backed by defined entry points and targets' },
  feat4Title: { ar: 'أدوات وحاسبات مالية متقدمة', en: 'Advanced Financial Calculators' },
  feat4Desc: { ar: 'حاسبات اللوت، أرباح الذهب، الزكاة، وتحويل العملات', en: 'Lot size, gold profit, zakat, and currency conversion calculators' },
  feat5Title: { ar: 'مجتمع وتواصل مباشر للمتداولين', en: 'Live Traders Community' },
  feat5Desc: { ar: 'تبادل التحليلات والخبرات في غرفة التداول الحية', en: 'Exchange analysis and insights in the live trading chat room' },
  heroCheck1: { ar: 'تغطية شامله للأسواق 24/7', en: '24/7 Comprehensive Market Coverage' },
  heroCheck2: { ar: 'ذكاء اصطناعي فائق SMC/ICT', en: 'Advanced SMC/ICT Artificial Intelligence' },
  heroCheck3: { ar: 'حاسبات أسعار الذهب والصاغة', en: 'Gold Market & Refinery Calculators' },
  heroCheck4: { ar: 'تحديثات لحظية بدون إعادة تنشيط', en: 'Real-time Updates Without Refresh' },
  heroCheck5: { ar: 'غرفة تداول ومجتمع حصري', en: 'Exclusive Chat Room & Community' },
  heroCheck6: { ar: 'منصة آمنة ومتوافقة مع الجوال', en: 'Secure & Mobile Responsive Platform' },
  heroDescription: { ar: 'تابع أسعار الذهب لحظة بلحظة، استخدم محلل الشارت بالذكاء الاصطناعي، واحصل على إشارات تداول احترافية.', en: 'Track live gold prices, use AI chart analyst, and get professional trading signals.' },
  history: { ar: 'السجل والتاريخ', en: 'History' },
  liveGoldPrice: { ar: 'سعر الذهب المباشر', en: 'Live Gold Price' },
  livePrices: { ar: 'الأسعار المباشرة', en: 'Live Prices' },
  memberships: { ar: 'باقات العضوية', en: 'Membership Plans' },
  new: { ar: 'جديد', en: 'New' },
  news: { ar: 'الأخبار والتحليلات', en: 'News & Analysis' },
  performance: { ar: 'الأداء والإحصائيات', en: 'Performance & Stats' },
  primaryBtn: { ar: 'ابدأ التحليل الآن', en: 'Start Analysis Now' },
  privacy: { ar: 'سياسة الخصوصية', en: 'Privacy Policy' },
  pwaInstall: { ar: 'تثبيت التطبيق على الجهاز', en: 'Install App on Device' },
  readGuide: { ar: 'اقرأ الدليل الشامل', en: 'Read Full Guide' },
  readTime: { ar: 'وقت القراءة', en: 'Read Time' },
  searchAcademy: { ar: 'ابحث في مقالات ودروس الأكاديمية...', en: 'Search academy articles & lessons...' },
  secondaryBtn: { ar: 'تصفح الأسعار المباشرة', en: 'Browse Live Prices' },
  settings: { ar: 'الإعدادات', en: 'Settings' },
  stat1Label: { ar: 'مستخدم نشط', en: 'Active Users' },
  stat2Label: { ar: 'نسبة دقة التوصيات', en: 'Signal Accuracy' },
  stat3Label: { ar: 'شارت تم تحليله', en: 'Charts Analyzed' },
  stat4Label: { ar: 'دولة مغطاة', en: 'Countries Covered' },
  stat5Label: { ar: 'تحديثات يومية', en: 'Daily Updates' },
  support: { ar: 'الدعم الفني', en: 'Support' },

  // Contact Modal & General Form Keys
  fullName: { ar: 'الاسم بالكامل', en: 'Full Name' },
  name: { ar: 'الاسم', en: 'Name' },
  email: { ar: 'البريد الإلكتروني', en: 'Email' },
  message: { ar: 'الرسالة', en: 'Message' },
  sendMessage: { ar: 'إرسال الرسالة', en: 'Send Message' },
  sentSuccessfully: { ar: 'تم الإرسال بنجاح!', en: 'Sent Successfully!' },
  ok: { ar: 'حسناً', en: 'OK' },
};

/**
 * Universal Translation Helper
 * Supports dot-notation paths (e.g. t('home.hero.title', lang)), flat keys,
 * parameter string interpolation (e.g. t('welcomeUser', lang, { name: 'Ahmed' })),
 * and defaultValue options (e.g. t('someKey', { defaultValue: 'Default Text' })).
 */
export function t(
  key: string,
  langOrParams?: Language | Record<string, any>,
  params?: Record<string, string | number>
): string {
  const lang: Language =
    typeof langOrParams === 'string' && SUPPORTED_LANGUAGES.some((l) => l.code === langOrParams)
      ? (langOrParams as Language)
      : DEFAULT_LANGUAGE;
  let options: Record<string, any> = {};

  if (typeof langOrParams === 'object' && langOrParams !== null) {
    options = langOrParams;
  } else if (params) {
    options = params;
  }

  let text: string | undefined = undefined;

  // 1. Try dot notation in structuredLocales (e.g. home.hero.title or common.save)
  if (key.includes('.')) {
    const parts = key.split('.');
    let targetObj: any = (structuredLocales as any)[lang] || (structuredLocales as any)['ar'];
    for (const p of parts) {
      if (targetObj && typeof targetObj === 'object' && p in targetObj) {
        targetObj = targetObj[p];
      } else {
        targetObj = undefined;
        break;
      }
    }
    if (typeof targetObj === 'string') {
      text = targetObj;
    }
  }

  // 2a. Complete 14-language UI pack (nav, gold card, tax note, crypto, signals, SEO...)
  if (!text) {
    text = packLookup(key, lang);
  }

  // 2b. Try flat key dictionary in translations object (lang -> en -> ar)
  if (!text) {
    const entry = translations[key];
    if (entry) {
      text = entry[lang] || entry.en || entry.ar;
    }
  }

  // 3. Fallback to defaultValue option or humanized key string
  if (!text) {
    if (options.defaultValue && typeof options.defaultValue === 'string') {
      text = options.defaultValue;
    } else {
      text = key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase());
    }
  }

  // 4. Parameter Interpolation
  if (options) {
    Object.entries(options).forEach(([pKey, pVal]) => {
      if (pKey !== 'defaultValue' && pKey !== 'lang' && pVal !== undefined && pVal !== null) {
        text = text!.replace(new RegExp(`\\{${pKey}\\}`, 'g'), String(pVal));
      }
    });
  }

  return text || key;
}

/**
 * Helper to get localized string from dynamic entity fields (e.g. titleAr vs titleEn, nameAr vs nameEn)
 */
export function getLocalizedText(entity: any, fieldBaseName: string, lang?: Language): string {
  if (!entity) return '';
  const docLang =
    typeof document !== 'undefined' ? (document.documentElement.lang as Language) : undefined;
  const active: Language =
    lang && SUPPORTED_LANGUAGES.some((l) => l.code === lang)
      ? lang
      : docLang && SUPPORTED_LANGUAGES.some((l) => l.code === docLang)
      ? docLang
      : DEFAULT_LANGUAGE;

  if (active === 'ar') {
    return entity[fieldBaseName + 'Ar'] || entity[fieldBaseName] || entity[fieldBaseName + 'En'] || '';
  }

  const cap = active.charAt(0).toUpperCase() + active.slice(1);
  return (
    entity[fieldBaseName + cap] ||
    entity[fieldBaseName + 'En'] ||
    entity[fieldBaseName] ||
    entity[fieldBaseName + 'Ar'] ||
    ''
  );
}
