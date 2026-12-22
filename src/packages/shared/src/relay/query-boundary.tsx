import { Component, type ReactNode, Suspense, useState } from 'react';
import { RelayEnvironmentProvider, useRelayEnvironment, useSubscribeToInvalidationState } from 'react-relay';
import type { Environment } from 'relay-runtime';

import { AppRelayEnvironment } from './app-relay-environment';

type QueryBoundaryProps = {
  fallback: ReactNode;
  errorFallback: ReactNode | ((retry: () => void) => ReactNode);
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

function RetryOnRefresh({ retry }: { retry: () => void }) {
  useSubscribeToInvalidationState([], retry);
  return null;
}

class ErrorBoundary extends Component<
  { fallback: QueryBoundaryProps['errorFallback']; onRetry: () => void; children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  retry = () => {
    this.props.onRetry();
    this.setState({ hasError: false });
  };

  render() {
    const { fallback, children } = this.props;
    if (!this.state.hasError) {
      return children;
    }
    return (
      <>
        <RetryOnRefresh retry={this.retry} />
        {typeof fallback === 'function' ? fallback(this.retry) : fallback}
      </>
    );
  }
}

export function QueryBoundary({ fallback, errorFallback, children }: QueryBoundaryProps) {
  const environment = useRelayEnvironment();
  const [retried, setRetried] = useState<{ from: Environment; environment: Environment } | null>(null);

  const forgetFailedQueries = () => {
    if (environment instanceof AppRelayEnvironment) {
      setRetried({ from: environment, environment: environment.withoutFailedQueries() });
    }
  };

  return (
    <RelayEnvironmentProvider environment={retried?.from === environment ? retried.environment : environment}>
      <ErrorBoundary fallback={errorFallback} onRetry={forgetFailedQueries}>
        <Suspense fallback={fallback}>{children}</Suspense>
      </ErrorBoundary>
    </RelayEnvironmentProvider>
  );
}
