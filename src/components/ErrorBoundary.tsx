import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F0] text-[#13221B] flex items-center justify-center p-6">
          <div className="max-w-md w-full p-8 rounded-2xl bg-white border border-[#0F2E22]/15 text-center space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#0F2E22]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#475950] leading-relaxed">
              We ran into an unexpected issue displaying this page. Reloading usually resolves it.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="min-h-11 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
