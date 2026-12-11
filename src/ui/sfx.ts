/**
 * Tiny synthesised UI sounds (no audio files). Nothing plays until the player has
 * pressed something, because the AudioContext is only created on first use from an
 * input handler. Sounds are feedback only; nothing depends on hearing them.
 */
export type Sfx = 'move' | 'select' | 'blocked' | 'hit' | 'shield' | 'alarm' | 'success';

const TONES: Record<Sfx, { f: number; f2?: number; d: number; type: OscillatorType; g: number }> = {
  move: { f: 520, d: 0.04, type: 'square', g: 0.05 },
  select: { f: 330, f2: 660, d: 0.09, type: 'square', g: 0.08 },
  blocked: { f: 140, d: 0.12, type: 'sawtooth', g: 0.06 },
  hit: { f: 90, f2: 40, d: 0.25, type: 'sawtooth', g: 0.14 },
  shield: { f: 700, f2: 300, d: 0.18, type: 'triangle', g: 0.1 },
  alarm: { f: 440, f2: 330, d: 0.3, type: 'square', g: 0.07 },
  success: { f: 440, f2: 880, d: 0.25, type: 'triangle', g: 0.1 },
};

export class SfxPlayer {
  private ctx: AudioContext | null = null;
  constructor(private volume: () => number) {}

  play(kind: Sfx): void {
    const vol = this.volume();
    if (vol <= 0) return;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx ??= new AC();
      const ctx = this.ctx;
      const t = TONES[kind];
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = t.type;
      o.frequency.setValueAtTime(t.f, ctx.currentTime);
      if (t.f2) o.frequency.linearRampToValueAtTime(t.f2, ctx.currentTime + t.d);
      g.gain.setValueAtTime(t.g * vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t.d);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + t.d + 0.02);
    } catch {
      /* audio is optional */
    }
  }
}
