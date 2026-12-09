import { useState, useEffect } from 'react';
import { TradingSignal, SignalAssetOption } from '../types';
import { signalsService, autoSignalsApi, SignalHistoryResponse } from '../services/signalsService';
import { authService } from '../services/authService';

export const useTradingSignals = (overrideUserRoleOrTier?: string) => {
  const [currentUser] = useState(() => authService.getCurrentUser());

  const resolveTier = (): string => {
    // 1. If logged-in user is Admin / Super Admin -> ALWAYS return 'admin'
    if (currentUser && authService.isAdminUser(currentUser)) {
      return 'admin';
    }
    // 2. If override string is passed and indicates Admin -> return 'admin'
    if (overrideUserRoleOrTier && overrideUserRoleOrTier.trim()) {
      const str = overrideUserRoleOrTier.toLowerCase().trim();
      if (authService.isAdminUser(overrideUserRoleOrTier) || str.includes('admin') || str.includes('مشرف') || str.includes('مدير')) {
        return 'admin';
      }
      if (str.includes('royal')) return 'royal';
      if (str.includes('vip') || str.includes('ملكية')) return 'vip';
      if (str.includes('gold') || str.includes('pro') || str.includes('ذهبية')) return 'gold';
      return str;
    }
    // 3. For regular members, resolve membership plan tier:
    if (currentUser) {
      const plan = (currentUser.membershipPlan || '').toLowerCase();
      if (plan.includes('royal')) return 'royal';
      if (plan.includes('vip') || plan.includes('ملكية')) return 'vip';
      if (plan.includes('gold') || plan.includes('pro') || plan.includes('ذهبية')) return 'gold';
    }
    return 'free';
  };

  const userTier = resolveTier();

  const [signals, setSignals] = useState<TradingSignal[]>(() => signalsService.getSignals(userTier));
  const [assets, setAssets] = useState<SignalAssetOption[]>(() => signalsService.getAssets());
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      setLoading(true);
      const [fetchedSignals, fetchedAssets] = await Promise.all([
        signalsService.fetchSignals(userTier),
        signalsService.fetchAssets(),
      ]);
      if (isMounted) {
        setSignals(fetchedSignals);
        setAssets(fetchedAssets);
        setLoading(false);
      }
    };

    loadData();

    // Periodic fallback sync only when tab is visible and SSE stream is disconnected (avoids redundant 5s polling)
    const pollInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (signalsService.isRealTimeConnected()) return;
      signalsService.fetchSignals(userTier);
    }, 15000);

    // Subscribe to real-time changes
    const unsubscribe = signalsService.subscribe(() => {
      if (isMounted) {
        setSignals([...signalsService.getSignals(userTier)]);
        setAssets([...signalsService.getAssets()]);
      }
    });

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
      unsubscribe();
    };
  }, [userTier]);

  const addSignal = async (signalData: any) => {
    return await signalsService.addSignal(signalData);
  };

  const updateSignal = async (id: string, updates: any) => {
    return await signalsService.updateSignal(id, updates);
  };

  const deleteSignal = async (id: string) => {
    return await signalsService.deleteSignal(id);
  };

  const addAsset = async (nameAr: string, symbol: string, category?: string) => {
    return await signalsService.addAsset(nameAr, symbol, category);
  };

  return {
    signals,
    assets,
    loading,
    addSignal,
    updateSignal,
    deleteSignal,
    addAsset,
    refetch: () => {
      signalsService.fetchSignals(userTier);
      signalsService.fetchAssets();
    }
  };
};


/** Real, server-computed track record (win rate, profit factor, ledger). Never fabricated client-side. */
export const useSignalHistory = (filters: Record<string, string | number | undefined> = {}, pollMs = 30000) => {
  const [data, setData] = useState<SignalHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(filters);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const d = await autoSignalsApi.history(filters);
      if (alive) {
        setData(d);
        setLoading(false);
      }
    };
    load();
    const t = setInterval(load, pollMs);
    return () => {
      alive = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, pollMs]);

  return {
    loading,
    stats: data?.stats ?? null,
    filteredStats: data?.filteredStats ?? null,
    ledger: data?.ledger ?? [],
    total: data?.total ?? 0,
    refetch: async () => setData(await autoSignalsApi.history(filters)),
  };
};

/** Hourly auto-scanner status + admin controls. */
export const useAutoScanner = (pollMs = 15000) => {
  const [status, setStatus] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = async () => setStatus(await autoSignalsApi.status());

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const s = await autoSignalsApi.status();
      if (alive) setStatus(s);
    };
    load();
    const t = setInterval(load, pollMs);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [pollMs]);

  const scanNow = async (assets?: string[]) => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await autoSignalsApi.scanNow(assets);
      setMessage(r?.success === false ? `تعذر تنفيذ المسح: ${r.error || ''}` : r?.message || 'اكتمل المسح');
      await refresh();
      signalsService.fetchSignals();
      return r;
    } finally {
      setBusy(false);
    }
  };

  const setEnabled = async (enabled: boolean) => {
    await autoSignalsApi.setConfig({ enabled });
    await refresh();
  };

  const cancelSignal = async (id: string, reason?: string) => {
    const r = await autoSignalsApi.setLifecycle(id, 'CANCELLED', reason);
    await refresh();
    signalsService.fetchSignals();
    return r;
  };

  return { status, busy, message, refresh, scanNow, setEnabled, cancelSignal };
};