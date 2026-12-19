import { Component, type ReactNode, Suspense } from 'react';

type QueryBoundaryProps = {
  fallback: ReactNode;
  errorFallback: ReactNode | ((retry: () => void) => ReactNode);
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

class ErrorBoundary extends Component<
  { fallback: QueryBoundaryProps['errorFallback']; children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    const { fallback, children } = this.props;
    if (!this.state.hasError) {
      return children;
    }
    return typeof fallback === 'function' ? fallback(() => this.setState({ hasError: false })) : fallback;
  }
}

export function QueryBoundary({ fallback, errorFallback, children }: QueryBoundaryProps) {
  return (
    <ErrorBoundary fallback={errorFallback}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </ErrorBoundary>
  );
}
