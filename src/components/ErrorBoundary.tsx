import React, { Component, ReactNode, ErrorInfo } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { logger } from '../services/logger';
import {
  clientDiagnosticsService,
  generateDiagnosticErrorId,
  sanitizeStackTrace,
} from '../services/clientDiagnosticsService';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  stageName?: string;
  compact?: boolean;
  silentOnError?: boolean;
}

interface State {
  hasError: boolean;
  errorInfo: string | null;
  errorId: string | null;
  stage: string;
  retryCount: number;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorInfo: null,
    errorId: null,
    stage: 'ui_render',
    retryCount: 0,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      errorInfo: error?.message || 'render_error',
      errorId: generateDiagnosticErrorId('GP'),
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const msg = error?.message || 'Unknown UI error';
    const stage =
      this.props.stageName ||
      (this.props.fallbackTitle ? 'section_boundary' : 'global_app_boundary');
    const cleanStack = sanitizeStackTrace(error?.stack || errorInfo?.componentStack);
    const errorId = this.state.errorId || generateDiagnosticErrorId('GP');

    this.setState({ errorId, stage });

    logger.error(
      'ErrorBoundary',
      `[${errorId}] Stage=${stage}: ${msg}`,
      cleanStack
    );
    clientDiagnosticsService.recordEvent(
      'react_boundary',
      stage,
      msg,
      undefined,
      {
        errorId,
        stage,
        stack: cleanStack,
      }
    );
  }

  public handleReset = () => {
    this.setState((prev) => ({
      hasError: false,
      errorInfo: null,
      errorId: null,
      retryCount: prev.retryCount + 1,
    }));
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.silentOnError) {
        return null;
      }

      const isAr =
        typeof document !== 'undefined' ? document.documentElement.lang !== 'en' : true;

      return (
        <div
          data-testid="gp-error-boundary-fallback"
          dir={isAr ? 'rtl' : 'ltr'}
          className={`${this.props.compact ? 'p-4 my-2' : 'p-6 my-4'} rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-center`}
        >
          <div className="w-11 h-11 rounded-full bg-[#17171D] border border-white/10 text-[#DFBE6F] flex items-center justify-center mx-auto mb-3">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="text-sm sm:text-base font-bold text-[#F5F6F8] mb-1">
            {this.props.fallbackTitle ||
              (isAr ? 'تعذر تحميل هذا القسم حالياً' : 'Unable to display this section right now')}
          </h3>
          <p className="text-xs text-[#9CA3AF] mb-4 max-w-md mx-auto leading-relaxed">
            {isAr
              ? 'حدث خطأ مؤقت في عرض هذا الجزء. بياناتك وحسابك آمنان تماماً — يمكنك إعادة المحاولة فوراً.'
              : 'A temporary display error occurred in this section. Your account and data are completely safe.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              data-testid="gp-error-retry-btn"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-xs transition-colors shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
            </button>
            <button
              type="button"
              data-testid="gp-error-clean-cache-btn"
              onClick={() => void clientDiagnosticsService.requestSafeRecovery(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#181921] border border-white/15 text-[#F5F6F8] font-bold text-xs transition-colors cursor-pointer"
            >
              <span>{isAr ? 'تنظيف الكاش المؤقت' : 'Clear Temp Cache'}</span>
            </button>
          </div>
          {this.state.errorId && (
            <div dir="ltr" className="mt-3 text-[10.5px] font-mono text-[#6E7582]">
              {this.state.errorId} · {this.state.stage}
            </div>
          )}
        </div>
      );
    }

    return <React.Fragment key={this.state.retryCount}>{this.props.children}</React.Fragment>;
  }
}
