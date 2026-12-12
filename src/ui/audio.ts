import type { Settings } from '../storage/settings';
import type { Sfx } from './sfx';

type Channel = 'music' | 'ambience';
const base = import.meta.env.BASE_URL + 'assets/audio/';
const cues: Record<Sfx, [string, string]> = {
  move: ['ui','focus'], select: ['ui','select'], blocked: ['ui','unavailable'],
  hit: ['sfx','hull_impact'], shield: ['sfx','shield_hit'], alarm: ['sfx','fire_alert'], success: ['sfx','reward'],
};
export class ArtAudio {
  private unlocked = false;
  private sceneId = '';
  private tracks = new Map<Channel, {id:string; audio:HTMLAudioElement}>();
  private retiring = new Set<HTMLAudioElement>();
  private effects = new Set<HTMLAudioElement>();
  private timer: ReturnType<typeof setInterval> | undefined;
  constructor(private settings: () => Settings, private speaking: () => boolean) {}
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    this.scene(this.sceneId);
    this.timer = setInterval(() => this.refresh(), 100);
  }
  scene(id: string): void {
    this.sceneId = id;
    if (!this.unlocked) return;
    const combat = id.includes('combat');
    const story = /encounter|story|opening|crew-talk/.test(id);
    const game = id.startsWith('game-') || combat || story;
    this.track('music', combat ? 'hostile_contact' : story ? 'beyond_the_relay' : game ? 'silent_lanes' : 'dead_signal_theme');
    this.track('ambience', game ? (story ? 'derelict_air' : id.includes('ship') ? 'engine_room' : 'bridge_hum') : '');
    this.refresh();
  }
  private volume(channel: Channel): number {
    const s = this.settings();
    return s.muted ? 0 : s.masterVolume * (channel === 'music' ? s.musicVolume : s.ambienceVolume) *
      (s.duckMusicDuringSpeech && this.speaking() ? 0.2 : 1);
  }
  private track(channel: Channel, id: string): void {
    const old = this.tracks.get(channel);
    if (old?.id === id) return;
    if (old) { this.retiring.add(old.audio); this.tracks.delete(channel); }
    if (!id) return;
    const a = new Audio(base + channel + '/' + id + '.ogg');
    a.loop = true; a.volume = 0;
    a.addEventListener('error', () => {
      if (this.tracks.get(channel)?.audio !== a) return;
      a.src = base + channel + '/' + id + '.mp3';
      if (this.volume(channel) > 0) void a.play().catch(() => {});
    }, {once:true});
    this.tracks.set(channel, {id,audio:a});
    if (this.volume(channel) > 0) void a.play().catch(() => {});
  }
  refresh(): void {
    if (!this.unlocked) return;
    const s = this.settings();
    for (const [channel, {audio:a}] of this.tracks) {
      const target = this.volume(channel);
      if (s.muted || target === 0) { a.volume = 0; a.pause(); continue; }
      a.volume += Math.max(-0.05, Math.min(0.05, target-a.volume));
      if (a.paused && !a.error) void a.play().catch(() => {});
    }
    for (const a of this.retiring) {
      a.volume = s.muted ? 0 : Math.max(0,a.volume-0.05);
      if (!a.volume) { a.pause(); this.retiring.delete(a); }
    }
    if (s.muted) for (const a of this.effects) { a.pause(); this.effects.delete(a); }
  }
  play(kind: Sfx): void {
    if (kind === 'move' && !this.settings().focusCueEnabled) return;
    const [category,id] = cues[kind];
    this.effect(category,id);
  }
  effect(category: string, id: string): void {
    const s = this.settings();
    const volume = s.muted ? 0 : s.masterVolume * (category === 'ui' ? s.uiVolume : s.sfxVolume);
    if (!this.unlocked || !volume || this.effects.size >= 8) return;
    const a = new Audio(base + category + '/' + id + '.wav');
    a.volume = volume;
    this.effects.add(a);
    const done = () => this.effects.delete(a);
    a.addEventListener('ended',done,{once:true});
    a.addEventListener('error',done,{once:true});
    void a.play().catch(done);
  }
}
