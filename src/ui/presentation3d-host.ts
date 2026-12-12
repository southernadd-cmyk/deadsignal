/** Mounts the 3D15 renderer onto a decorative canvas; never owns game actions. */
import { createManagedRenderer, createWebGLRenderer, createSoftwareRenderer,
  narrativeCameraTrack, sampleCamera, sampleCombat, sampleCombatCamera, type Renderer, type SceneDescriptor, type CombatDescriptor, type CombatFrame } from '../presentation3d/index.mjs';
import type { Presentation3D } from './presentation3d';

export class PresentationHost {
  private renderer: (Renderer & { canvas: HTMLCanvasElement; backend: string }) | null = null;
  private lastScene: Presentation3D['scene'] | null = null;
  private readonly root: HTMLElement;
  private observer: ResizeObserver | null = null;
  private frameId: number | null = null;
  private readonly frameMinimumMs = 1000 / 30; // capped for modest devices
  private lastFrameMs = -Infinity;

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
    const hud = this.root.querySelector<HTMLElement>('#combat-hud')!;
    hud.hidden = !payload?.replay;
    if (!payload) {
      this.stopAnimation();
      return;
    }
    this.root.querySelector<HTMLElement>('#scene-heading')!.textContent = payload.heading;
    this.root.querySelector<HTMLElement>('#scene-subtitle')!.textContent = payload.subtitle;
    const line = this.root.querySelector<HTMLElement>('#scene-dialogue')!;
    line.textContent = payload.dialogue ?? '';
    line.hidden = !payload.dialogue;
    if (!this.renderer) this.mount();
    if (!this.renderer) return;
    if (this.lastScene !== payload.scene) {
      this.stopAnimation();
      this.lastScene = payload.scene;
      this.renderer.setScene(payload.scene);
      if (payload.replay && payload.scene.combat) {
        const scene = payload.scene as SceneDescriptor & { combat: CombatDescriptor };
        if (reducedMotion) this.paintCombat(scene, scene.combat.compiled.duration, true);
        else this.startCombatReplay(scene);
      } else {
        // Dialogue and choices never advance on a timer.
        const track = narrativeCameraTrack(payload.scene);
        if (track) this.renderer.setCamera(sampleCamera(track, track.duration, { reducedMotion }).camera);
      }
    } else if (payload.replay && payload.scene.combat && reducedMotion && this.frameId !== null) {
      this.stopAnimation();
      this.paintCombat(payload.scene as SceneDescriptor & { combat: CombatDescriptor },
        payload.scene.combat.compiled.duration, true);
    }
    this.renderer.draw();
  }

  private paintCombat(scene: SceneDescriptor & { combat: CombatDescriptor }, elapsed: number, reducedMotion: boolean): boolean {
    if (!this.renderer) return true;
    const frame = sampleCombat(scene, elapsed);
    this.renderer.setTransforms(frame.transforms);
    this.renderer.setCamera(sampleCombatCamera(scene, frame, { reducedMotion }), false);
    const line = this.root.querySelector<HTMLElement>('#scene-dialogue')!;
    if (line.textContent !== frame.text) line.textContent = frame.text;
    line.hidden = false;
    this.updateCombatHud(frame);
    this.renderer.draw();
    return frame.finished;
  }

  /** Read-only survival strip; the semantic combat report remains fully available beside it. */
  private updateCombatHud(frame: CombatFrame): void {
    for (const side of ['player', 'enemy'] as const) {
      const h = frame.state[side];
      const hullPct = Math.max(0, Math.min(100, Math.round(h.hull / h.hullMax * 100)));
      const shieldPct = Math.max(0, Math.min(100, Math.round(h.shield / Math.max(1, h.shieldMax) * 100)));
      const readout = this.root.querySelector<HTMLElement>(`.combat-readout[data-ship="${side}"]`)!;
      readout.dataset.danger = hullPct <= 25 ? 'critical' : hullPct <= 50 ? 'damaged' : 'normal';
      this.root.querySelector<HTMLElement>(`#combat-${side}-value`)!.textContent =
        `${h.hull}/${h.hullMax} H · ${h.shield}/${h.shieldMax} S${h.status !== 'active' ? ' · '+h.status.toUpperCase() : ''}`;
      this.root.querySelector<HTMLElement>(`#combat-${side}-hull`)!.style.width = `${hullPct}%`;
      this.root.querySelector<HTMLElement>(`#combat-${side}-shield`)!.style.width = `${shieldPct}%`;
    }
  }

  private startCombatReplay(scene: SceneDescriptor & { combat: CombatDescriptor }): void {
    const startedAt = performance.now();
    const tick = (now: number) => {
      this.frameId = null;
      if (this.lastScene !== scene || this.root.hidden) return;
      if (now - this.lastFrameMs >= this.frameMinimumMs) {
        this.lastFrameMs = now;
        if (this.paintCombat(scene, now - startedAt, false)) return;
      }
      this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private stopAnimation(): void {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
    this.lastFrameMs = -Infinity;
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
    this.stopAnimation();
    this.observer?.disconnect();
    this.observer = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.lastScene = null;
  }
}
