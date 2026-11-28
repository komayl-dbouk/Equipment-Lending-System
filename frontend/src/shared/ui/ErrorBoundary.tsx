import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from './StatePanel';
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(_error: Error, _info: ErrorInfo) { /* logging is intentionally deferred to a shared client boundary */ }
  render() { return this.state.failed ? <ErrorState onRetry={() => this.setState({ failed: false })} /> : this.props.children; }
}
