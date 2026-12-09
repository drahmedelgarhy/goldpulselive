export class ConnectionManager {
  private ws: WebSocket | null = null;
  private pollingTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private isWsConnected = false;
  private isStopped = false;
  private wsCallback: ((data: { 
    symbol: string; 
    price: number;
    bid?: number;
    ask?: number;
    open?: number;
    high?: number;
    low?: number;
  }) => void) | null = null;

  public initWebSocket(onTick: (data: { 
    symbol: string; 
    price: number;
    bid?: number;
    ask?: number;
    open?: number;
    high?: number;
    low?: number;
  }) => void): void {
    this.isStopped = false;
    this.wsCallback = onTick;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    try {
      // Connect to public Binance WS ticker for real-time live BTC & ETH ticks
      const wsUrl = 'wss://stream.binance.com:9443/ws/btcusdt@ticker/ethusdt@ticker';
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isWsConnected = true;
      };

      this.ws.onmessage = (event) => {
        if (this.isStopped) return;
        try {
          const payload = JSON.parse(event.data);
          if (payload && payload.s && payload.c) {
            const price = parseFloat(payload.c);
            const bid = payload.b ? parseFloat(payload.b) : undefined;
            const ask = payload.a ? parseFloat(payload.a) : undefined;
            const open = payload.o ? parseFloat(payload.o) : undefined;
            const high = payload.h ? parseFloat(payload.h) : undefined;
            const low = payload.l ? parseFloat(payload.l) : undefined;

            const symbolMap: Record<string, string> = {
              'BTCUSDT': 'BTC/USD',
              'ETHUSDT': 'ETH/USD',
            };

            const mappedSymbol = symbolMap[payload.s];
            if (mappedSymbol) {
              this.wsCallback?.({ 
                symbol: mappedSymbol, 
                price,
                bid,
                ask,
                open,
                high,
                low,
              });
            }
          }
        } catch (e) {}
      };

      this.ws.onerror = () => {
        this.isWsConnected = false;
      };

      this.ws.onclose = () => {
        this.isWsConnected = false;
        if (this.isStopped) return;
        // Attempt clean reconnection after 10 seconds
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          if (!this.isWsConnected && !this.isStopped) {
            this.initWebSocket(onTick);
          }
        }, 10000);
      };
    } catch (e) {
      this.isWsConnected = false;
    }
  }

  public startUnifiedPolling(intervalMs: number, pollFn: () => Promise<void>): void {
    this.isStopped = false;
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
    }

    // Run initial fetch immediately in background
    pollFn().catch(() => {});

    // Schedule regular unified polling interval (skip hidden background tabs to prevent UI/network churn)
    this.pollingTimer = setInterval(() => {
      if (this.isStopped) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      pollFn().catch(() => {});
    }, intervalMs);
  }

  public stopAll(): void {
    this.isStopped = true;
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch (e) {}
      this.ws = null;
    }
    this.isWsConnected = false;
  }

  public getStatus(): { isWsConnected: boolean; isPollingActive: boolean } {
    return {
      isWsConnected: this.isWsConnected,
      isPollingActive: this.pollingTimer !== null,
    };
  }
}

export const connectionManager = new ConnectionManager();
