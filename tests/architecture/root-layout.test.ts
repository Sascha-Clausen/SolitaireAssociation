import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const layout = readFileSync(join(ROOT, 'src', 'app', '_layout.tsx'), 'utf8');

describe('root layout', () => {
  it('draws the shared background once, behind a transparent stack', () => {
    expect(layout.match(/<PanningBackground\b/g)).toHaveLength(1);
    expect(layout.indexOf('<PanningBackground')).toBeLessThan(layout.indexOf('<Stack'));
    expect(layout).toMatch(/contentStyle:\s*\{\s*backgroundColor:\s*'transparent'/);
  });

  it('gives the screens no background of their own', () => {
    expect(layout).not.toContain('ThemedScreen');
    expect(layout).not.toContain('screenLayout');
    expect(layout).not.toMatch(/<ThemeBackground\b/);
  });

  it('slides every screen in from the right and sets the pan depth from the path', () => {
    expect(layout).toContain("animation: 'slide_from_right'");
    expect(layout).toMatch(/backgroundDepth\(usePathname\(\)\)/);
  });

  it('brings the start screen back like Back when a screen with no history replaces itself with it', () => {
    expect(layout).toMatch(
      /<Stack\.Screen\s+name="index"\s+options=\{\{\s*animationTypeForReplace:\s*'pop'\s*\}\}/,
    );
  });

  it('keeps no screen component that paints an opaque fill over the root background', () => {
    const themedScreen = join(ROOT, 'src', 'presentation', 'themes', 'themed-screen.tsx');
    expect(() => readFileSync(themedScreen, 'utf8')).toThrow();
  });
});
