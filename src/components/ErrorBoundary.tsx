import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('BlessYou UI ErrorBoundary caught:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while displaying your sneeze tracker.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          if (parsed.error.includes('Quota exceeded')) {
            friendly = 'Daily database quota has been reached. It resets at midnight Pacific.';
          } else if (parsed.error.includes('permission') || parsed.error.includes('insufficient')) {
            friendly = 'Database access was denied. Please sign in again with a verified Google account.';
          } else {
            friendly = parsed.error;
          }
        }
      } catch {
        // non-JSON error
      }

      return (
        <div className="min-h-screen bg-[#F6F3EC] text-[#111111] flex items-center justify-center p-6">
          <div className="poster-card max-w-md w-full p-8 space-y-5">
            <p className="font-mono text-xs text-[#E6392E] font-semibold">BlessYou · Recovery</p>
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              Whoa, a massive sneeze broke the view.
            </h1>
            <p className="text-sm text-[#52524E] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="poster-btn inline-flex items-center gap-2 bg-[#111111] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload BlessYou
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
