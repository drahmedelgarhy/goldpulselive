import { authService } from './authService';

export interface KaratQuoteDto {
  sell: number;
  buy: number;
  spread: number;
}

export interface LocalGoldSnapshotDto {
  success: boolean;
  mode: 'live_local' | 'market_average' | 'manual_admin' | 'global_calculated';
  modeLabelAr: string;
  modeLabelEn: string;
  isLiveLocal: boolean;
  isStale: boolean;
  staleReason: string | null;
  sourceId: string;
  sourceLabelAr: string;
  sourceLabelEn: string;
  subSourcesUsed: string[];
  karats: {
    k24: KaratQuoteDto;
    k22: KaratQuoteDto;
    k21: KaratQuoteDto;
    k18: KaratQuoteDto;
    k14: KaratQuoteDto;
    goldPound: KaratQuoteDto;
  };
  globalReference: {
    xauUsd: number;
    bankUsdEgp: number;
    k24: number;
    k22: number;
    k21: number;
    k18: number;
    k14: number;
    goldPound: number;
    providerName: string;
    updatedAt: string | null;
    isFresh: boolean;
    isFallback: boolean;
  };
  gap: {
    isVerifiedLocal: boolean;
    gap24Egp: number | null;
    gap21Egp: number | null;
    gapPercent: number | null;
    saghaUsdEgp: number | null;
    saghaDollarDeltaEgp: number | null;
    dealerSpread21kEgp: number;
    dealerSpread24kEgp: number;
    conceptualSeparation: {
      localPremiumNoteAr: string;
      localPremiumNoteEn: string;
      dealerSpreadNoteAr: string;
      dealerSpreadNoteEn: string;
      makingFeeExcluded: true;
      stampAndVatExcluded: true;
      makingFeeAndTaxNoteAr: string;
      makingFeeAndTaxNoteEn: string;
    };
  };
  providerUpdatedAt: string | null;
  fetchedAt: string;
  expiresAt: string | null;
  disclaimerAr: string;
  disclaimerEn: string;
  anomalyWarnings: string[];
  dynamicSaghaRateEgp?: number | null;
  dynamicSaghaDeltaEgp?: number;
  dynamicSaghaSpread21Egp?: number;
}

function jsonHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...authService.getAuthHeaders(),
  };
}

export const localGoldApi = {
  async getPublicSnapshot(): Promise<LocalGoldSnapshotDto | null> {
    try {
      const res = await fetch('/api/markets/egypt-local-gold');
      if (!res.ok) return null;
      const d = await res.json();
      return d?.success ? (d as LocalGoldSnapshotDto) : null;
    } catch {
      return null;
    }
  },

  async getAdminStatus(): Promise<any | null> {
    try {
      const res = await fetch('/api/admin/local-gold/status', {
        headers: authService.getAuthHeaders(),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },

  async updateAdminConfig(patch: Record<string, any>): Promise<any> {
    const res = await fetch('/api/admin/local-gold/config', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({ success: false }));
    if (data?.success && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('goldpulse:local-gold-updated', { detail: data.snapshot || null }));
    }
    return data;
  },

  async updateSaghaDollarDelta(payload: {
    saghaDollarRateEgp?: number | null;
    saghaDollarDeltaEgp?: number;
    saghaBuySpread21Egp?: number;
  }): Promise<any> {
    const res = await fetch('/api/admin/local-gold/sagha-delta', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({ success: false }));
    if (data?.success && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('goldpulse:local-gold-updated', { detail: data.snapshot || null }));
    }
    return data;
  },

  async createManualOverride(payload: {
    k21Sell: number;
    k21Buy: number;
    k24Sell?: number;
    k24Buy?: number;
    k18Sell?: number;
    k18Buy?: number;
    k14Sell?: number;
    k14Buy?: number;
    sourceLabelAr?: string;
    reason: string;
    ttlMinutes: number;
  }): Promise<any> {
    const res = await fetch('/api/admin/local-gold/manual-override', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({ success: false }));
    if (data?.success && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('goldpulse:local-gold-updated', { detail: data.snapshot || null }));
    }
    return data;
  },

  async revokeManualOverride(): Promise<any> {
    const res = await fetch('/api/admin/local-gold/manual-override', {
      method: 'DELETE',
      headers: authService.getAuthHeaders(),
    });
    const data = await res.json().catch(() => ({ success: false }));
    if (data?.success && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('goldpulse:local-gold-updated', { detail: data.snapshot || null }));
    }
    return data;
  },

  async forceRefresh(): Promise<any> {
    const res = await fetch('/api/admin/local-gold/refresh', {
      method: 'POST',
      headers: jsonHeaders(),
    });
    const data = await res.json().catch(() => ({ success: false }));
    if (data?.success && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('goldpulse:local-gold-updated', { detail: data.snapshot || null }));
    }
    return data;
  },

  async getHistory(limit = 60): Promise<{ success: boolean; history: any[]; audit: any[] } | null> {
    try {
      const res = await fetch(`/api/admin/local-gold/history?limit=${limit}`, {
        headers: authService.getAuthHeaders(),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
};
