'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { getUserFriendlyErrorMessage } from '@/app/lib/errors/errorMessages';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    
    // エラーログをサーバーに送信（オプション）
    if (typeof window !== 'undefined') {
      try {
        fetch('/api/error-log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: error.message,
            stack: error.stack,
            componentStack: errorInfo.componentStack,
            timestamp: new Date().toISOString(),
          }),
        }).catch(() => {
          // エラーログの送信に失敗しても続行
        });
      } catch (e) {
        // エラーログの送信に失敗しても続行
      }
    }

    this.setState({
      error,
      errorInfo,
    });
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const errorMessage = this.state.error
        ? getUserFriendlyErrorMessage(this.state.error)
        : '予期しないエラーが発生しました';

      return (
        <div className="min-h-screen bg-[#1a1a1a] flex items-center justify-center p-4">
          <div className="bg-[#252525] border border-[#3a3a3a] rounded-lg p-6 max-w-md w-full">
            <h2 className="text-lg font-semibold text-[#e0e0e0] mb-4">
              エラーが発生しました
            </h2>
            <p className="text-sm text-[#a0a0a0] mb-4">
              {errorMessage}
            </p>
            <div className="flex gap-2">
              <button
                onClick={this.handleReset}
                className="px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors text-sm font-medium"
              >
                再試行
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors text-sm"
              >
                ページを再読み込み
              </button>
            </div>
            {process.env.NODE_ENV === 'development' && this.state.error && (
              <details className="mt-4">
                <summary className="text-xs text-[#707070] cursor-pointer">
                  詳細情報（開発モード）
                </summary>
                <pre className="mt-2 p-2 bg-[#1a1a1a] rounded text-[10px] text-[#a0a0a0] overflow-auto max-h-40">
                  {this.state.error.stack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}


