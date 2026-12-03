declare namespace jest {
  interface Matchers<R> {
    toHaveAnimatedStyle(style: Record<string, unknown>): R;
  }
}
