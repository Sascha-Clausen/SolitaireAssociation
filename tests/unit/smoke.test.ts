import { colors, gameTheme, spacing } from '@/presentation/theme';

describe('test harness', () => {
  it('runs TypeScript tests and resolves the @/ path alias', () => {
    expect(colors.felt).toBe('#1E6B45');
    expect(spacing.md).toBe(12);
    expect(gameTheme.colors).toBe(colors);
  });
});
