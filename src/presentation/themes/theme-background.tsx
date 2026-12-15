import { useTheme } from './theme-context';

/** The current theme's art, filling its parent behind everything else. */
export function ThemeBackground() {
  const { Background } = useTheme();
  return <Background />;
}
