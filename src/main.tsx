import React from 'react';
import {createRoot} from 'react-dom/client';
import {LeanCallEntry} from './components/LeanCallEntry.tsx';
import './index.css';

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends React.Component<{children: React.ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[AppErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          className="fixed inset-0 flex items-center justify-center bg-[#FAF9F5] text-[#183A8A] p-6"
          style={{fontFamily: '"EB Garamond", Georgia, serif'}}
        >
          <div className="max-w-md w-full border border-[#183A8A]/25 bg-white p-6 flex flex-col gap-3">
            <div className="text-[22px] tracking-[0.06em] font-medium">Scene Interrupted</div>
            <p className="text-[15px] text-[#4A63A3] leading-snug">
              A graphics or module load error occurred. Reload to restore the workspace cleanly.
            </p>
            <div className="font-mono text-[11px] text-[#183A8A]/80 bg-[#FAF9F5] border border-[#183A8A]/15 p-2 break-words">
              {this.state.error.message || 'Unexpected runtime error'}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="self-start px-4 py-1.5 bg-[#183A8A] text-[#FAF9F5] text-[15px] cursor-pointer hover:bg-[#10296A]"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <LeanCallEntry />
  </AppErrorBoundary>,
);
