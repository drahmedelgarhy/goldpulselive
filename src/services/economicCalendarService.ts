import { EconomicEvent } from '../types';

export interface EconomicCalendarEvent extends EconomicEvent {
  category?: 'inflation' | 'rates' | 'employment' | 'growth' | 'central-bank';
  goldImpactHintAr?: string;
  goldImpactHintEn?: string;
  scheduledIso?: string;
  status?: 'released' | 'upcoming' | 'cached';
}

export interface EconomicCalendarResponse {
  success: boolean;
  events: EconomicCalendarEvent[];
  source: string;
  cached?: boolean;
  unavailable?: boolean;
  updatedAt?: string;
}

export class EconomicCalendarService {
  private events: EconomicCalendarEvent[] = [];
  private lastSource = 'scheduled_macro_feed';
  private isCached = false;

  public async fetchEvents(filterCurrency?: string): Promise<EconomicCalendarResponse> {
    try {
      const qs = filterCurrency && filterCurrency !== 'ALL' ? `?currency=${encodeURIComponent(filterCurrency)}` : '';
      const res = await fetch(`/api/markets/calendar${qs}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.events)) {
          this.events = data.events;
          this.lastSource = data.source || 'goldprice_calendar_api';
          this.isCached = Boolean(data.cached);
          return {
            success: true,
            events: data.events,
            source: this.lastSource,
            cached: this.isCached,
            updatedAt: data.updatedAt,
          };
        }
      }
    } catch (err) {
      console.warn('[EconomicCalendarService] Failed to fetch /api/markets/calendar:', err);
    }

    const filtered = this.getEvents(filterCurrency);
    return {
      success: filtered.length > 0,
      events: filtered,
      source: this.lastSource,
      cached: true,
      unavailable: filtered.length === 0,
    };
  }

  public getEvents(filterCurrency?: string): EconomicCalendarEvent[] {
    const list = this.events || [];
    if (!filterCurrency || filterCurrency === 'ALL') return list;
    return list.filter((e) => e && e.currency === filterCurrency);
  }
}

export const economicCalendarService = new EconomicCalendarService();
