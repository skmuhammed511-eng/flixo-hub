import React from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#09090B] p-6 text-white">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#131317] p-6 text-center space-y-4">
            <h1 className="font-display text-lg font-bold">FLIXO HUB</h1>
            <p className="text-sm text-zinc-300">
              A temporary display error occurred. Your uploaded videos and channel data remain safely stored in cloud.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#EC4899] px-5 py-2 text-sm font-semibold text-white hover:bg-[#DB2777]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
