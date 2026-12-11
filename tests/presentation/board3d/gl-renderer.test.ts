import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { createGLRenderer } from '@/presentation/board3d/gl-renderer';

// Stands in for three's WebGLRenderer: it runs the same WebGL 1 check (three r163+) on the
// context it is given, so the test needs no real GL.
jest.mock('three', () => ({
  WebGLRenderer: class {
    constructor({ context }: { context: object }) {
      const WebGL1 = (globalThis as { WebGLRenderingContext?: new () => object })
        .WebGLRenderingContext;
      if (typeof WebGL1 !== 'undefined' && context instanceof WebGL1) {
        throw new Error('THREE.WebGLRenderer: WebGL 1 is not supported since r163.');
      }
    }
    setPixelRatio() {}
    setSize(...args: unknown[]) {
      mockSetSize(...args);
    }
    dispose() {
      mockDispose();
    }
  },
}));

const mockSetSize = jest.fn();
const mockDispose = jest.fn();

type Globals = { WebGLRenderingContext?: unknown };
const globals = globalThis as Globals;

// The context classes as an Expo Go build without the expo-gl 58.0.4 fix defines them:
// WebGL2RenderingContext inherits from WebGLRenderingContext.
class LegacyWebGLRenderingContext {}
class LegacyWebGL2RenderingContext extends LegacyWebGLRenderingContext {}

const contextOf = (ContextClass: new () => object, supportsWebGL2: boolean) =>
  Object.assign(new ContextClass(), {
    supportsWebGL2,
    drawingBufferWidth: 360,
    drawingBufferHeight: 640,
    endFrameEXP: jest.fn(),
  }) as unknown as ExpoWebGLRenderingContext;

beforeEach(() => {
  globals.WebGLRenderingContext = LegacyWebGLRenderingContext;
});

afterEach(() => {
  delete globals.WebGLRenderingContext;
});

describe('createGLRenderer', () => {
  it('accepts a WebGL 2 context that Expo Go also marks as WebGL 1', () => {
    const gl = contextOf(LegacyWebGL2RenderingContext, true);
    expect(() => createGLRenderer(gl)).not.toThrow();
  });

  it('leaves the global WebGL context class as it was', () => {
    createGLRenderer(contextOf(LegacyWebGL2RenderingContext, true));
    expect(globals.WebGLRenderingContext).toBe(LegacyWebGLRenderingContext);
  });

  it('still refuses a context without WebGL 2, and leaves the global as it was', () => {
    const gl = contextOf(LegacyWebGLRenderingContext, false);
    expect(() => createGLRenderer(gl)).toThrow('WebGL 1 is not supported');
    expect(globals.WebGLRenderingContext).toBe(LegacyWebGLRenderingContext);
  });

  it('disposes the renderer', () => {
    createGLRenderer(contextOf(LegacyWebGL2RenderingContext, true)).dispose();
    expect(mockDispose).toHaveBeenCalledTimes(1);
  });

  describe('syncSize', () => {
    beforeEach(() => {
      mockSetSize.mockClear();
    });

    it('resizes the renderer to the drawing buffer once it changes size', () => {
      const gl = contextOf(LegacyWebGL2RenderingContext, true);
      const renderer = createGLRenderer(gl);
      Object.assign(gl, { drawingBufferWidth: 300, drawingBufferHeight: 500 });
      renderer.syncSize();
      expect(mockSetSize).toHaveBeenLastCalledWith(300, 500, false);
    });

    it('leaves the renderer alone while the drawing buffer keeps its size', () => {
      const renderer = createGLRenderer(contextOf(LegacyWebGL2RenderingContext, true));
      renderer.syncSize();
      expect(mockSetSize).toHaveBeenCalledTimes(1);
    });
  });
});
