import { colors, gameTheme, spacing } from '@/presentation/theme';

describe('test harness', () => {
  it('runs TypeScript tests and resolves the @/ path alias', () => {
    expect(colors.felt).toBe('#2F6B57');
    expect(spacing.md).toBe(12);
    expect(gameTheme.colors).toBe(colors);
  });
});
