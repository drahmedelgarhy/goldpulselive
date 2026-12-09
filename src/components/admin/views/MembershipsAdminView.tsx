import React, { useState, useEffect } from'react';
import { Award, Check, Plus, Edit3, Trash2, Tag, Percent, Save, Power } from'lucide-react';
import { subscriptionService, PlanPackage } from'../../../services/subscriptionService';

interface MembershipsAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const MembershipsAdminView: React.FC<MembershipsAdminViewProps> = ({ onSuccessToast }) => {
  const [plans, setPlans] = useState<PlanPackage[]>(() => subscriptionService.getAllPlansAdmin());

  const [editingPlan, setEditingPlan] = useState<Partial<PlanPackage> | null>(null);

  const reloadPlans = () => {
    setPlans(subscriptionService.getAllPlansAdmin());
  };

  useEffect(() => {
    reloadPlans();
  }, []);

  const [coupons, setCoupons] = useState([
    { code:'GOLD2026', discountPercent: 20, usageLimit: 100, usedCount: 34, expiresAt:'2026-12-31' },
    { code:'VIP-ROYAL', discountPercent: 30, usageLimit: 50, usedCount: 12, expiresAt:'2026-08-15' },
  ]);

  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponDisc, setNewCouponDisc] = useState('25');

  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) return;

    setCoupons([
      ...coupons,
      {
        code: newCouponCode.trim().toUpperCase(),
        discountPercent: parseInt(newCouponDisc) || 20,
        usageLimit: 100,
        usedCount: 0,
        expiresAt:'2026-12-31',
      },
    ]);

    setNewCouponCode('');
    onSuccessToast('تم إنشاء كوبون الخصم بنجاح 🎟️');
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan || !editingPlan.name) return;

    const planToSave: PlanPackage = {
      id: editingPlan.id ||`plan_${Date.now()}`,
      name: editingPlan.name,
      nameEn: editingPlan.nameEn || editingPlan.name,
      descriptionAr: editingPlan.descriptionAr ||'',
      price: Number(editingPlan.price || 0),
      priceYearly: Number(editingPlan.priceYearly || 0),
      billingPeriod: editingPlan.billingPeriod ||'شهرية',
      color: editingPlan.color ||'from-[#C9A24B]/20 via-[#0A0A0D] to-[#050506]',
      borderGlow: editingPlan.borderGlow ||'border-[#C9A24B]/35',
      features: editingPlan.features || ['إشارات التداول المباشرة','تحليلات الذهب الذكية'],
      isActive: editingPlan.isActive !== undefined ? editingPlan.isActive : true,
      badge: editingPlan.badge ||'',
      limits: {
        tradingSignalsLimit: editingPlan.limits?.tradingSignalsLimit || 50,
        aiAnalysesLimit: editingPlan.limits?.aiAnalysesLimit || 20,
        aiTokensIncluded: editingPlan.limits?.aiTokensIncluded || 200,
        hasAiAccess: true,
        hasCommunityAccess: true,
        hasChatAccess: true,
        hasAcademyAccess: true,
        hasVipSignalsAccess: true,
      }
    };

    subscriptionService.savePlan(planToSave);
    reloadPlans();
    setEditingPlan(null);
    onSuccessToast('تم حفظ خطة الاشتراك وتحديث الأسعار بنجاح ✅');
  };

  const handleToggleActive = (plan: PlanPackage) => {
    subscriptionService.togglePlanStatus(plan.id);
    reloadPlans();
    onSuccessToast(`تم تغيير حالة تفعيل الخطة بنجاح`);
  };

  const handleDeletePlan = (planId: string) => {
    if (window.confirm('هل أنت متاكد من حذف هذه الخطة؟')) {
      subscriptionService.deletePlan(planId);
      reloadPlans();
      onSuccessToast('تم حذف الخطة من النظام �️');
    }
  };

  return (
    <div className="space-y-6 dir-rtl font-sans">
      
      {/* Header */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-[#F5F6F8]" />
            إدارة خطط الاشتراكات والكوبونات (Dynamic Memberships Control)
          </h1>
          <p className="text-xs text-gray-400 font-medium mt-1">
            إضافة وتعديل خطط العضوية، تعديل الأسعار، رصيد التوكنز، وحظر أو تفعيل الخطط مباشرة
          </p>
        </div>

        <button
          onClick={() => setEditingPlan({ name:'', price: 49, priceYearly: 399, features: ['تنبيهات فورية','دعم VIP'], isActive: true })}
          className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs flex items-center gap-2 shadow-lg hover:brightness-110 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة خطة جديدة</span>
        </button>
      </div>

      {/* Plan Edit Modal / inline form */}
      {editingPlan && (
        <form onSubmit={handleSavePlan} className="bg-[#0A0A0D] p-6 rounded-3xl border border-[#C9A24B]/35 shadow-2xl space-y-4">
          <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
            <Edit3 className="w-4 h-4" />
            {editingPlan.id ?'تعديل بيانات الخطة' :'إنشاء خطة اشتراك جديدة'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold">
            <div>
              <label className="block text-gray-300 mb-1">اسم الخطة (بالعربية):</label>
              <input
                type="text"
                required
                value={editingPlan.name ||''}
                onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] outline-none"
              />
            </div>

            <div>
              <label className="block text-gray-300 mb-1">السعر الشهري ($USD):</label>
              <input
                type="number"
                required
                value={editingPlan.price ?? 0}
                onChange={(e) => setEditingPlan({ ...editingPlan, price: parseFloat(e.target.value) })}
                className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-gray-300 mb-1">السعر السنوي ($USD):</label>
              <input
                type="number"
                required
                value={editingPlan.priceYearly ?? 0}
                onChange={(e) => setEditingPlan({ ...editingPlan, priceYearly: parseFloat(e.target.value) })}
                className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-gray-300 mb-1">شارة تمييز العضوية (Badge):</label>
              <input
                type="text"
                placeholder="مثال: الأكثر شعبية"
                value={editingPlan.badge ||''}
                onChange={(e) => setEditingPlan({ ...editingPlan, badge: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/15">
            <button
              type="button"
              onClick={() => setEditingPlan(null)}
              className="px-4 py-2 rounded-xl bg-gray-800 text-gray-300 text-xs font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-black flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>حفظ التعديلات</span>
            </button>
          </div>
        </form>
      )}

      {/* Plans List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {plans.map((p) => (
          <div key={p.id} className={`bg-[#0A0A0D] p-5 rounded-3xl border ${p.isActive ?'border-white/15' :'border-white/15 opacity-75'} shadow-md space-y-3`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-white">{p.name}</h3>
                {p.badge && (
                  <span className="px-2 py-0.5 rounded-full bg-[#C9A24B]/15 text-[#F5F6F8] text-[10px] font-bold">
                    {p.badge}
                  </span>
                )}
              </div>
              <span className="text-xs font-bold text-[#F5F6F8] font-mono">${p.price} / {p.billingPeriod ||'شهرياً'}</span>
            </div>

            <div className="text-xs text-gray-400 font-mono flex items-center justify-between">
              <span>الاشتراك السنوي: ${p.priceYearly || 0}</span>
              <span className="text-[#F5F6F8] font-bold">التوكنز: {p.limits?.aiTokensIncluded || 0} / شهر</span>
            </div>

            <div className="pt-2 border-t border-white/15 flex items-center justify-between">
              <button
                onClick={() => handleToggleActive(p)}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-bold flex items-center gap-1 ${p.isActive ?'bg-[#17171D] text-[#F5F6F8]' :'bg-[#111115] text-[#D4D7DE]'}`}
              >
                <Power className="w-3 h-3" />
                <span>{p.isActive ?'خطة مفعّلة' :'خطة معطّلة'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setEditingPlan(p)}
                  className="px-3 py-1.5 rounded-xl bg-[#111115] text-gray-200 text-xs font-bold hover:text-[#F5F6F8]"
                >
                  تعديل الخطة
                </button>
                <button
                  onClick={() => handleDeletePlan(p.id)}
                  className="p-1.5 rounded-xl bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D]"
                  title="حذف الخطة"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Coupons Section */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl space-y-4">
        <h3 className="text-xs font-black text-white flex items-center gap-2">
          <Tag className="w-4 h-4 text-[#F5F6F8]" />
          كوبونات وأكواد الخصم الترويجية
        </h3>

        <form onSubmit={handleAddCoupon} className="flex gap-2">
          <input
            type="text"
            required
            placeholder="كود الكوبون (مثال: SAVE25)"
            value={newCouponCode}
            onChange={(e) => setNewCouponCode(e.target.value)}
            className="p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] font-mono uppercase"
          />
          <input
            type="number"
            required
            placeholder="نسبة الخصم %"
            value={newCouponDisc}
            onChange={(e) => setNewCouponDisc(e.target.value)}
            className="w-24 p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] font-mono"
          />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs cursor-pointer">
            إضافة كوبون
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {coupons.map((c, idx) => (
            <div key={idx} className="p-3 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-between text-xs">
              <div>
                <span className="font-mono font-bold text-[#F5F6F8] block">{c.code}</span>
                <span className="text-[10px] text-gray-400">خصم: {c.discountPercent}% • استخدم {c.usedCount} مرة</span>
              </div>
              <span className="text-[10px] text-[#F5F6F8] font-mono">ساري حتى {c.expiresAt}</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};

