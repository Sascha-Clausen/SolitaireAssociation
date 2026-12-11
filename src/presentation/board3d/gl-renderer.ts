import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { WebGLRenderer } from 'three';

export type GLRenderer = {
  readonly renderer: WebGLRenderer;
  /** Hands the finished frame to the screen. */
  readonly endFrame: () => void;
};

/**
 * A Three.js renderer on an expo-gl context (ADR-0014). expo-gl has no canvas, so the renderer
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

  const renderer = new WebGLRenderer({ canvas, context: gl, antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  return { renderer, endFrame: () => gl.endFrameEXP() };
}
