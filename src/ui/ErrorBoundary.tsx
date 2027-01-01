import { Component, type ErrorInfo, type ReactNode } from 'react'

/**
 * One place a failed chunk or a thrown render stops. A stale tab after a deploy asks for
 * lazy chunks that no longer exist; without a boundary that blanks the whole page.
 * `fallback` renders in place of the subtree; `onError` lets the owner switch to another
 * path (Home gives the page back to its still of the globe).
 */
export class ErrorBoundary extends Component<
  { fallback?: ReactNode; onError?: (error: unknown) => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error(error, info.componentStack)
    this.props.onError?.(error)
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}
