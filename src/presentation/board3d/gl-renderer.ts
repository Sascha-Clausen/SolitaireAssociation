import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { WebGLRenderer } from 'three';

export type GLRenderer = {
  readonly renderer: WebGLRenderer;
  /** Hands the finished frame to the screen. */
  readonly endFrame: () => void;
  /** Call once per frame: the drawing buffer can change size when the board area does. */
  readonly syncSize: () => void;
  /** Frees the renderer's WebGL resources. */
  readonly dispose: () => void;
};

/**
 * A Three.js renderer on an expo-gl context (ADR-0017). expo-gl has no canvas, so the renderer
 * gets a stand-in with the drawing buffer's size, and the frame is shown with `endFrameEXP`.
 */
export function createGLRenderer(gl: ExpoWebGLRenderingContext): GLRenderer {
  const width = gl.drawingBufferWidth;
  const height = gl.drawingBufferHeight;
  const canvas = {
    width,
    height,
    clientWidth: width,
    clientHeight: height,
    style: {},
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    getContext: () => gl,
  } as unknown as HTMLCanvasElement;

  const renderer = withWebGL2Context(
    gl,
    () => new WebGLRenderer({ canvas, context: gl, antialias: false }),
  );
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  let rendererSize = { width, height };
  return {
    renderer,
    endFrame: () => gl.endFrameEXP(),
    dispose: () => renderer.dispose(),
    syncSize: () => {
      const buffer = { width: gl.drawingBufferWidth, height: gl.drawingBufferHeight };
      if (buffer.width === rendererSize.width && buffer.height === rendererSize.height) return;
      rendererSize = buffer;
      renderer.setSize(buffer.width, buffer.height, false);
    },
  };
}

type ContextGlobals = { WebGLRenderingContext?: unknown };
/** expo-gl sets `supportsWebGL2` on each context; its types leave it out. */
type ExpoContext = ExpoWebGLRenderingContext & { readonly supportsWebGL2?: boolean };

/**
 * Expo Go builds with expo-gl before 58.0.4 make a WebGL 2 context `instanceof
 * WebGLRenderingContext`, and three r163+ refuses it as WebGL 1. While a context that reports
 * `supportsWebGL2` is handed to three, the global class is hidden, then put back.
 */
function withWebGL2Context<T>(gl: ExpoContext, create: () => T): T {
  const globals = globalThis as ContextGlobals;
  if (!gl.supportsWebGL2 || !('WebGLRenderingContext' in globals)) return create();
  const original = globals.WebGLRenderingContext;
  globals.WebGLRenderingContext = undefined;
  try {
    return create();
  } finally {
    globals.WebGLRenderingContext = original;
  }
}
