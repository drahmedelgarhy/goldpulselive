// Centralized Logger System
export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
  details?: any;
}

class Logger {
  private logs: LogEntry[] = [];
  private maxLogs = 100;
  private listeners: Array<(logs: LogEntry[]) => void> = [];

  public log(level: LogLevel, source: string, message: string, details?: any) {
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toLocaleTimeString('ar-EG'),
      level,
      source,
      message,
      details,
    };

    this.logs.unshift(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.pop();
    }

    if (level === 'error') {
      console.error(`[${source}] ${message}`, details || '');
    } else if (level === 'warn') {
      console.warn(`[${source}] ${message}`, details || '');
    } else {
      console.log(`[${source}] ${message}`, details || '');
    }

    this.notify();
  }

  public info(source: string, message: string, details?: any) {
    this.log('info', source, message, details);
  }

  public warn(source: string, message: string, details?: any) {
    this.log('warn', source, message, details);
  }

  public error(source: string, message: string, details?: any) {
    this.log('error', source, message, details);
  }

  public getLogs(): LogEntry[] {
    return [...this.logs];
  }

  public subscribe(listener: (logs: LogEntry[]) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l(this.logs));
  }
}

export const logger = new Logger();
