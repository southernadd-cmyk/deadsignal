/** Mounts the 3D15 renderer onto a decorative canvas; never owns game actions. */
import { graphicsQuality } from '../access/graphics';
import THREE from '../presentation3d/three-runtime.mjs';
import { createManagedRenderer, createThreeRenderer, createWebGLRenderer, createSoftwareRenderer,
  narrativeCameraTrack, sampleCamera, sampleCombat, sampleCombatCamera, type Renderer, type SceneDescriptor, type CombatDescriptor, type CombatFrame } from '../presentation3d/index.mjs';
import type { Presentation3D } from './presentation3d';
import { createCombatPlaybackClock, combatFrameIntervalMs } from '../presentation3d/index.mjs';

export class PresentationHost {
  private renderer: (Renderer & { canvas: HTMLCanvasElement; backend: string }) | null = null;
  private quality=graphicsQuality();
  private stopQuality=this.quality?.subscribe(()=>{this.root.dataset.quality=this.quality!.get().mode;this.renderer?.draw();});
  private lastScene: Presentation3D['scene'] | null = null;
  private readonly root: HTMLElement;
  private observer: ResizeObserver | null = null;
  private frameId: number | null = null;
  private lastFrameMs = -Infinity;

  constructor(root: HTMLElement) {
    this.root = root;
    if(this.quality)this.root.dataset.quality=this.quality.get().mode;
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.renderer?.draw());
      this.observer.observe(root);
    }
    window.addEventListener('pagehide', () => this.dispose(), { once: true });
  }

  show(payload: Presentation3D | undefined, reducedMotion: boolean): void {
    this.root.hidden = !payload;
    this.root.dataset.sceneMode = payload?.scene.mode ?? '';
    const chart = payload?.scene.mode === 'navigation';
    const feed = this.root.querySelector<HTMLElement>('.scene-topline')!;
    const feedText = feed.childNodes[1];
    if (feedText?.nodeType === Node.TEXT_NODE) feedText.textContent = chart ? ' LIVE NAVIGATION ' : ' EXTERNAL CAMERA ';
    this.root.querySelector<HTMLElement>('.scene-topline-right')!.textContent = chart ? 'SECTOR CHART' : 'VISUAL LINK';
    const hud = this.root.querySelector<HTMLElement>('#combat-hud')!;
    hud.hidden = !payload?.replay;
    if (!payload) {
      this.stopAnimation();
      this.lastScene = null; // reopening a hidden replay must restore its first frame
      return;
    }
    this.root.querySelector<HTMLElement>('#scene-heading')!.textContent = payload.heading;
    this.root.querySelector<HTMLElement>('#scene-subtitle')!.textContent = payload.subtitle;
    const line = this.root.querySelector<HTMLElement>('#scene-dialogue')!;
    if (!payload.replay || this.lastScene !== payload.scene) {
      line.textContent = payload.dialogue ?? '';
      line.hidden = !payload.dialogue;
    }
    if (!this.renderer) this.mount();
    if (!this.renderer) return;
    if (this.lastScene !== payload.scene) {
      this.stopAnimation();
      this.lastScene = payload.scene;
      this.renderer.setScene(payload.scene);
      if (payload.replay && payload.scene.combat) {
        const scene = payload.scene as SceneDescriptor & { combat: CombatDescriptor };
        if (reducedMotion) this.paintCombat(scene, scene.combat.compiled.duration, true);
        else {
          this.paintCombat(scene, 0, false); // first authentic frame immediately, no blank pause
          this.startCombatReplay(scene);
        }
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
    // Static scene setters draw themselves. Replay uses one explicit draw per
    // admitted frame, not a redundant paint after every menu re-render.
  }

  private paintCombat(scene: SceneDescriptor & { combat: CombatDescriptor }, elapsed: number, reducedMotion: boolean): boolean {
    if (!this.renderer) return true;
    const frame = sampleCombat(scene, elapsed);
    this.renderer.setTransforms(frame.transforms, false);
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
    const clock = createCombatPlaybackClock();
    const tick = (now: number) => {
      this.frameId = null;
      if (this.lastScene !== scene || this.root.hidden) return;
      // Background tabs throttle RAF. The cosmetic clock must not fast-forward
      // a committed replay when the user returns to this tab.
      const visible = !document.hidden;
      const elapsed = clock.sample(now, visible);
      // CPU Canvas3D renders at 20 FPS; WebGL at 30. Both keep full input speed.
      const interval = combatFrameIntervalMs(this.renderer?.backend);
      if (visible && now - this.lastFrameMs >= interval) {
        this.lastFrameMs = now;
        if (this.paintCombat(scene, elapsed, false)) return;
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
      { name: 'Three.js', create: (target) => createThreeRenderer(THREE, target, this.quality) },
      { name: 'WebGL2', create: target=>createWebGLRenderer(target,this.quality) },
      { name: 'Canvas3D', create: target=>createSoftwareRenderer(target,this.quality) },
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
    this.stopQuality?.();
    this.observer?.disconnect();
    this.observer = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.lastScene = null;
  }
}
