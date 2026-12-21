import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  /** Changing this key resets the boundary (e.g. current screen id) */
  resetKey?: string;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Screen crashed:', error?.message, info?.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="max-w-xl mx-auto mt-12 p-6 rounded-xl bg-surface border border-default space-y-3 animate-fade-in">
        <div className="flex items-center gap-2 text-sm font-semibold text-primary">
          <AlertTriangle className="w-4 h-4 text-[var(--warning)]" />
          <span>Không gian làm việc gặp sự cố / This workspace crashed</span>
        </div>
        <p className="text-xs text-muted">
          Các phần khác của ứng dụng vẫn hoạt động bình thường. Bạn có thể tải lại không gian này.
        </p>
        <pre className="text-[11px] font-mono text-[var(--danger)] bg-subtle border border-default rounded-lg p-3 whitespace-pre-wrap break-all max-h-40 overflow-auto">
          {String(this.state.error?.message || this.state.error)}
        </pre>
        <button
          onClick={() => this.setState({ error: null })}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs btn-primary cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Tải lại không gian làm việc
        </button>
      </div>
    );
  }
}
