import { ProviderHealth } from './types';

export class HealthMonitor {
  private healthMap: Map<string, ProviderHealth> = new Map();

  constructor() {
    this.initDefaultChannels();
  }

  private initDefaultChannels(): void {
    const channels = [
      { id: 'metals', name: 'قناة أعيان المعادن (Gold & Silver Spot)' },
      { id: 'forex', name: 'قناة أسعار الصرف والفوركس (Forex & USD/EGP)' },
      { id: 'crypto', name: 'قناة العملات المشفرة (BTC & ETH)' },
      { id: 'indices', name: 'قناة المؤشرات النفطية والعالمية (Oil, DXY & Indices)' },
      { id: 'egypt_gold', name: 'محرك تسعير الصاغة المصرية (EGP Gold Engine)' },
    ];

    channels.forEach((ch) => {
      this.healthMap.set(ch.id, {
        id: ch.id,
        name: ch.name,
        channel: ch.id,
        status: 'healthy',
        latencyMs: 120,
        successCount: 1,
        errorCount: 0,
        lastSuccessTime: new Date().toLocaleTimeString('ar-EG-u-nu-latn'),
      });
    });
  }

  public recordSuccess(channelId: string, latencyMs: number): void {
    const current = this.healthMap.get(channelId) || {
      id: channelId,
      name: channelId,
      channel: channelId,
      status: 'healthy',
      latencyMs: 0,
      successCount: 0,
      errorCount: 0,
    };

    current.status = 'healthy';
    current.latencyMs = latencyMs;
    current.successCount += 1;
    current.lastSuccessTime = new Date().toLocaleTimeString('ar-EG-u-nu-latn');
    this.healthMap.set(channelId, current);
  }

  public recordError(channelId: string, errorMsg: string): void {
    const current = this.healthMap.get(channelId) || {
      id: channelId,
      name: channelId,
      channel: channelId,
      status: 'failing',
      latencyMs: 0,
      successCount: 0,
      errorCount: 0,
    };

    current.errorCount += 1;
    current.status = current.errorCount > 3 ? 'failing' : 'degraded';
    current.lastError = errorMsg;
    current.lastErrorTime = new Date().toLocaleTimeString('ar-EG-u-nu-latn');
    this.healthMap.set(channelId, current);
  }

  public getHealthMap(): Record<string, ProviderHealth> {
    const obj: Record<string, ProviderHealth> = {};
    this.healthMap.forEach((v, k) => {
      obj[k] = { ...v };
    });
    return obj;
  }
}

export const healthMonitor = new HealthMonitor();
