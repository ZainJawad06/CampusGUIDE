import { Component, type ErrorInfo, type ReactNode } from 'react';
import { DEFAULT_DATASET_ID } from '../app/constants';

export interface AppErrorBoundaryProps {
  children: ReactNode;
  datasetId?: string;
  resetKey?: string;
  variant?: 'full' | 'route';
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

/**
 * Top-level and route-level Paper & Ink error boundary.
 * Always keeps a working link to the offline-capable Emergency panel
 * and logs error details only in development.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('[CampusGuide ErrorBoundary]', error, info);
    }
  }

  componentDidUpdate(prevProps: Readonly<AppErrorBoundaryProps>): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const datasetId = this.props.datasetId || DEFAULT_DATASET_ID;
    const emergencyHref = `/c/${datasetId}/emergency`;
    const homeHref = `/c/${datasetId}`;
    const isFull = (this.props.variant ?? 'full') === 'full';

    const card = (
      <section
        role="alert"
        aria-labelledby="cg-error-title"
        className="pi-card pi-paper-grain pi-paper-surface relative z-[2] mx-auto w-full max-w-md space-y-4 text-center"
      >
        <div className="relative z-[2] space-y-3 py-2">
          <p className="pi-kicker text-[var(--terracotta)]">RECOVERABLE ERROR</p>
          <h1 id="cg-error-title" className="pi-serif text-[25px] leading-tight text-[var(--ink)]">
            Something went wrong
          </h1>
          <p className="pi-mono text-[13px] leading-relaxed text-[var(--ink-muted)]">
            Something went wrong — your emergency numbers are still available.
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            <a
              href={emergencyHref}
              className="pi-btn w-full border border-[var(--seal)] bg-[var(--seal)] text-[var(--paper-soft)] hover:bg-[var(--seal-deep)]"
            >
              Open emergency numbers
            </a>
            <button
              type="button"
              onClick={this.handleReset}
              className="pi-btn pi-btn--primary w-full"
            >
              Try again
            </button>
            <a href={homeHref} className="pi-btn pi-btn--secondary w-full">
              Go to campus home
            </a>
          </div>
        </div>
      </section>
    );

    if (!isFull) {
      return <div className="mx-auto max-w-md px-4 py-8">{card}</div>;
    }

    return (
      <div className="pi-portal-root">
        <div className="pi-column pi-navy-solid justify-center px-4 py-10">{card}</div>
      </div>
    );
  }
}
