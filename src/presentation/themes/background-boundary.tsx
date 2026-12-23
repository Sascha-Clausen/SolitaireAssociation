import { Component, type ReactNode } from 'react';

type Props = { readonly children: ReactNode; readonly onError: (error: unknown) => void };

/** Draws nothing when the theme's art fails, so the screens stay usable on the plain screen color. */
export class BackgroundBoundary extends Component<Props, { readonly failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
