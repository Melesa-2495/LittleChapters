import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getUserFriendlyError } from '../lib/utils';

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
      message: getUserFriendlyError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled application error:', error, info);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-[#EAE5DC] p-8 text-center shadow-sm">
            <h1 className="text-2xl font-serif text-[#2C2A26] mb-3">
              Something went wrong
            </h1>
            <p className="text-sm text-[#5C5850] leading-relaxed mb-6">
              {this.state.message || 'Little Chapters encountered an unexpected issue while loading your journal.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-6 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer"
            >
              Reload journal
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
