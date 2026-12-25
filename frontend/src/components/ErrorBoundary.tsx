import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected UI error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SealEscrow UI boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--surface-0)] p-6 text-[var(--text-primary)]">
          <div className="w-full max-w-md space-y-4 rounded-[24px] bg-[var(--surface-1)] p-4 shadow-card">
            <div className="flex items-center gap-2 text-[var(--status-danger-text)]">
              <AlertTriangle className="size-5 stroke-[1.5]" />
              <h2 className="font-serif text-xl font-medium leading-[1.15] tracking-[-0.02em]">
                Something went wrong
              </h2>
            </div>
            <p className="text-sm font-normal leading-[1.6] text-[var(--text-secondary)]">
              {this.state.message}
            </p>
            <Button
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
            >
              <RefreshCw className="size-4 stroke-[1.5]" />
              <span>Reload App</span>
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
