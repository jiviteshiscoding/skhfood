import React from 'react';

interface Props {
  children: React.ReactNode;
  /** Changing this clears a previous error, so navigating away recovers. */
  resetKey?: string;
}

export class ErrorBoundary extends React.Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('View failed to render:', error);
  }

  componentDidUpdate(previous: Props) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="ft-surface mx-auto my-10 max-w-md rounded-[1.75rem] p-8 text-center">
        <h2 className="text-xl font-medium">This page didn't load</h2>
        <p className="mt-2 text-sm text-slate-600">The connection may have dropped, or the app was updated while it was open.</p>
        <button onClick={() => window.location.reload()} className="mt-5 h-11 rounded-full bg-emerald-600 px-6 text-sm font-medium text-white">
          Reload
        </button>
      </div>
    );
  }
}
