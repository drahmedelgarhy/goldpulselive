import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Crosshair, Command, ArrowLeft } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { AdminModuleId, MASTER_MODULES_26 } from './master/masterApiClient';

interface AdminGlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectResult: (viewKey: string) => void;
  accessibleModules?: AdminModuleId[];
}

const MASTER_ACTIONS_SHORTCUTS: Array<{
  id: string;
  title: string;
  category: string;
  link: string;
  moduleId: AdminModuleId;
}> = [
  { id: 'act_scan', title: 'إجراء سريع: مسح الأخبار والتحقق (10 خطوات)', category: 'غرفة الأخبار الآلية', link: 'automated-newsroom', moduleId: 'automated_newsroom' },
  { id: 'act_gold', title: 'إجراء سريع: توليد تقارير أسعار الذهب اليومية', category: 'محرك نشر الذهب', link: 'gold-publishing', moduleId: 'gold_publishing' },
  { id: 'act_sched', title: 'إجراء سريع: المجدول التحريري واستعادة المهام', category: 'الجدولة التحريرية', link: 'editorial-scheduler', moduleId: 'gold_publishing' },
  { id: 'act_localai', title: 'إجراء سريع: نماذج الذكاء الاصطناعي المحلية (Ollama / llama.cpp)', category: 'الذكاء المحلي', link: 'local-ai', moduleId: 'system_config' },
  { id: 'act_palette', title: 'إجراء سريع: فحص لوحة الألوان المعتمدة ونشر التصميم', category: 'مدير التصميم', link: 'design-theme', moduleId: 'design_theme' },
  { id: 'act_backup', title: 'إجراء سريع: إنشاء نسخة احتياطية مشفرة AES-256-GCM', category: 'النسخ الاحتياطي', link: 'backup-restore', moduleId: 'backup_restore' },
  { id: 'act_rbac', title: 'إجراء سريع: تعديل مصفوفة الصلاحيات (11 دور × 27 وحدة)', category: 'الأدوار والصلاحيات', link: 'roles-permissions', moduleId: 'roles_permissions' },
  { id: 'act_sagha_mod', title: 'إجراء سريع: مراجعة إعلانات الذهب المستعمل وتوثيق محلات الصاغة', category: 'سوق الصاغة', link: 'al-sagha', moduleId: 'al_sagha' },
  { id: 'act_sagha_subs', title: 'إجراء سريع: إدارة اشتراكات وباقات متاجر الصاغة (99 ج.م)', category: 'سوق الصاغة', link: 'al-sagha', moduleId: 'al_sagha' },
];

export const AdminGlobalSearchModal: React.FC<AdminGlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onSelectResult,
  accessibleModules,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    const q = query.trim().toLowerCase();
    const allowedSet = accessibleModules && accessibleModules.length > 0 ? new Set(accessibleModules) : null;

    if (!q) {
      setResults([]);
      return;
    }

    const moduleMatches = MASTER_MODULES_26.filter((m) => {
      if (allowedSet && !allowedSet.has(m.moduleId)) return false;
      return (
        m.labelAr.toLowerCase().includes(q) ||
        m.labelEn.toLowerCase().includes(q) ||
        m.moduleId.toLowerCase().includes(q) ||
        m.tipAr.toLowerCase().includes(q)
      );
    }).map((m) => ({
      id: `mod_${m.moduleId}`,
      title: `#${m.num} ${m.labelAr} (${m.labelEn})`,
      category: 'وحدات التحكم الرئيسية (26)',
      link: m.viewKey,
    }));

    const actionMatches = MASTER_ACTIONS_SHORTCUTS.filter((a) => {
      if (allowedSet && !allowedSet.has(a.moduleId)) return false;
      return a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q);
    });

    const legacyMatches = adminService.searchAdmin(query);
    setResults([...moduleMatches, ...actionMatches, ...legacyMatches]);
  }, [query, accessibleModules]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/80 backdrop-blur-md dir-rtl font-['Cairo',sans-serif]">
      <div className="bg-[#0A0A0D] w-full max-w-2xl rounded-3xl border border-[#C9A24B]/35 shadow-2xl overflow-hidden relative text-right flex flex-col max-h-[80vh]">
        <div className="p-4 border-b border-white/10 flex items-center gap-3 bg-[#111115]">
          <Search className="w-5 h-5 text-[#D4D7DE] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="البحث في الوحدات الـ 26، الإجراءات السريعة، المستخدمين، والإعدادات..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-sm text-[#F5F6F8] placeholder-[#8A8F99] focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-[#17171D] text-[#B0B5BF] hover:text-[#F5F6F8] border border-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-2">
          {!query.trim() ? (
            <div className="py-10 text-center text-[#8A8F99] space-y-2.5">
              <Command className="w-8 h-8 mx-auto text-[#D4D7DE]" />
              <p className="text-xs font-bold text-[#D4D7DE]">
                ابحث للوصول الفوري إلى أي من الـ 26 وحدة تحكم وإجراءات الأتمتة والأمان
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] text-[#B0B5BF]">
                <span>أمثلة:</span>
                <span className="bg-[#111115] px-2 py-0.5 rounded border border-white/15">أخبار</span>
                <span className="bg-[#111115] px-2 py-0.5 rounded border border-white/15">ذهب</span>
                <span className="bg-[#111115] px-2 py-0.5 rounded border border-white/15">ترجمة</span>
                <span className="bg-[#111115] px-2 py-0.5 rounded border border-white/15">نسخ احتياطي</span>
                <span className="bg-[#111115] px-2 py-0.5 rounded border border-white/15">صلاحيات</span>
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-[#8A8F99] text-xs font-bold">
              لا توجد نتائج مطابقة لـ "{query}"
            </div>
          ) : (
            results.map((res) => (
              <button
                key={res.id}
                onClick={() => {
                  onSelectResult(res.link);
                  onClose();
                }}
                className="w-full p-3 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/35 text-right transition-all flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-[#17171D] border border-white/10 text-[#D4D7DE]">
                    <Crosshair className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#F5F6F8]">{res.title}</div>
                    <div className="text-[10px] text-[#8A8F99] font-medium mt-0.5">
                      التصنيف: {res.category}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-xs text-[#D4D7DE] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>الانتقال</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </div>
              </button>
            ))
          )}
        </div>

        <div className="p-3 bg-[#050506] border-t border-white/10 text-[10px] text-[#8A8F99] flex items-center justify-between">
          <span>GoldPulse Live Master Control Search (26 Modules)</span>
          <span className="font-mono">Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};
