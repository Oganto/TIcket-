import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-3xl font-extrabold">Something went wrong</h1>
        <p className="mt-3 text-[#454545]">Reload the page. If it keeps happening, your order reference is still safe — use order lookup to check your tickets.</p>
        <button className="btn btn-primary mt-6" onClick={() => window.location.reload()}>Reload</button>
      </div>
    )
  }
}
