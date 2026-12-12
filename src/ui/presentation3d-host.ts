/** Mounts the 3D15 renderer onto a decorative canvas; never owns game actions. */
import { createManagedRenderer, createWebGLRenderer, createSoftwareRenderer,
  narrativeCameraTrack, sampleCamera, type Renderer } from '../presentation3d/index.mjs';
import type { Presentation3D } from './presentation3d';

export class PresentationHost {
  private renderer: (Renderer & { canvas: HTMLCanvasElement; backend: string }) | null = null;
  private lastScene: Presentation3D['scene'] | null = null;
  private readonly root: HTMLElement;
  private observer: ResizeObserver | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.renderer?.draw());
      this.observer.observe(root);
    }
    window.addEventListener('pagehide', () => this.dispose(), { once: true });
  }

  show(payload: Presentation3D | undefined, reducedMotion: boolean): void {
    this.root.hidden = !payload;
    if (!payload) return;
    this.root.querySelector<HTMLElement>('#scene-heading')!.textContent = payload.heading;
    this.root.querySelector<HTMLElement>('#scene-subtitle')!.textContent = payload.subtitle;
    const line = this.root.querySelector<HTMLElement>('#scene-dialogue')!;
    line.textContent = payload.dialogue ?? '';
    line.hidden = !payload.dialogue;
    if (!this.renderer) this.mount();
    if (!this.renderer) return;
    if (this.lastScene !== payload.scene) {
      this.lastScene = payload.scene;
      this.renderer.setScene(payload.scene);
      // Camera tracks are presentation-only and start at their final static frame.
      // Dialogue and choices never advance on a timer, including in reduced motion.
      const track = narrativeCameraTrack(payload.scene);
      if (track) this.renderer.setCamera(sampleCamera(track, track.duration, { reducedMotion }).camera);
    }
    this.renderer.draw();
  }

  private mount(): void {
    const canvas = this.root.querySelector<HTMLCanvasElement>('#scene-canvas')!;
    const fallback = this.root.querySelector<HTMLElement>('#scene-fallback')!;
    this.renderer = createManagedRenderer(canvas, [
      { name: 'WebGL2', create: createWebGLRenderer },
      { name: 'Canvas3D', create: createSoftwareRenderer },
    ], { onStatus: ({ backend, errors }) => {
      fallback.hidden = backend !== 'Graphics offline';
      fallback.textContent = '3D graphics unavailable. All gameplay text and switch controls are still available.';
      this.root.dataset.backend = backend;
      this.root.closest('.layout')?.classList.toggle('graphics-online', backend !== 'Graphics offline');
      this.root.title = errors.length ? `Graphics fallback: ${errors.join(' | ')}` : backend;
    } });
  }

  dispose(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.lastScene = null;
  }
}
