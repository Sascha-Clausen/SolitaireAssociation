import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const layout = readFileSync(join(ROOT, 'src', 'app', '_layout.tsx'), 'utf8');

describe('root layout', () => {
  it('draws the shared background once, behind a transparent stack', () => {
    expect(layout.match(/<PanningBackground\b/g)).toHaveLength(1);
    expect(layout.indexOf('<PanningBackground')).toBeLessThan(layout.indexOf('<Stack'));
  });

  it('gives the screens no background of their own', () => {
    expect(layout).not.toContain('ThemedScreen');
    expect(layout).not.toContain('screenLayout');
    expect(layout).not.toMatch(/<ThemeBackground\b/);
  });

  it('uses the JavaScript stack, which keeps a leaving screen mounted until its slide ends', () => {
    expect(layout).toMatch(/import \{ Stack \} from 'expo-router\/js-stack'/);
    expect(layout).not.toMatch(/import \{[^}]*\bStack\b[^}]*\} from 'expo-router'/);
  });

  it('keeps the cards transparent and the previous screen rendered, so the pan shows through', () => {
    expect(layout).toMatch(/cardStyle:\s*\{\s*backgroundColor:\s*'transparent'/);
    expect(layout).toMatch(/detachPreviousScreen:\s*false/);
    expect(layout).toMatch(/cardOverlayEnabled:\s*false/);
    expect(layout).toMatch(/cardShadowEnabled:\s*false/);
  });

  it('slides with its own interpolator and timing, and sets the pan depth from the path', () => {
    expect(layout).toMatch(/cardStyleInterpolator:\s*slideInterpolator/);
    expect(layout).toMatch(/transitionSpec:\s*slideTransitionSpec/);
    expect(layout).not.toContain("animation: 'slide_from_right'");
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
