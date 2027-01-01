/**
 * App shell: owns settings, input, scanning, speech and the screen/dialog stack.
 * Screens are pure functions of app state that return text + a MenuNode tree; the
 * shell renders them into semantic HTML and hands the buttons to the ScanController.
 * No game rules live here.
 */
import {
  type ActionItem,
  type ConfirmSpec,
  type MenuEntry,
  type MenuNode,
  MAX_SCAN_GROUP,
  action,
  disabledReasonOf,
  isEnabled,
  resolveLevel,
} from '../access/menu';
import { InputController, type PressResult, type SwitchCommand } from '../access/input';
import { ScanController, type ScanHost } from '../access/scanner';
import { KeyboardController, keyboardEnabled } from '../access/keyboard';
import { HubScanner, hubAvailable, hubSettings, hubSubscribe, hubUpdate, hubHelp } from '../access/hub-scanner';
import { SpeechController, joinSpoken } from '../access/speech';
import { type Settings, loadSettings, saveSettings, sanitizeSettings } from '../storage/settings';
import { browserProfileStorage } from '../storage/profile';
import { RecordStore } from '../storage/record';
import { esc } from './html';
import { syncAaaShell } from './aaa-shell';
import {createCinematicStillService,stillKey} from '../presentation3d/cinematic-stills';
import { createEncounterTheatre, type TheatreScene } from './encounter-theatre';
import { createTitleTheatre } from './title-theatre';
import { createBridgeTheatre, fitBridgeOverview } from './bridge-theatre';
import { createNavigationTheatre } from './navigation-theatre';
import { createCrewTheatre } from './crew-theatre';
import { createEngineeringTheatre } from './engineering-theatre';
import { createJournalTheatre } from './journal-theatre';
import { createDockTheatre } from './dock-theatre';
import { createCombatTheatre } from './combat-theatre';
import type { Sfx } from './sfx';
import { ArtAudio } from './audio';
import { graphicsQuality } from '../access/graphics';
import { PresentationHost } from './presentation3d-host';
import { buildReadingPages, showReadingPage, fitStoryType, statusReadingHtml } from './layout-pages';
import type { Presentation3D } from './presentation3d';

export interface ScreenView {
  previousLines?: readonly string[];
  /** Stable screen id; changing it resets menu navigation. */
  id: string;
  title: string;
  /** Short status HTML shown in the top bar (resources, alerts). */
  status?: string;
  /** Main content HTML (already escaped). */
  body: string;
  menu: MenuNode[];
  menuTitle?: string;
  /** Preferred focus id when the screen (or a level) is entered. */
  focus?: string;
  /** Tutorial / guidance hint shown above the actions. */
  hint?: string;
  /** Visual theme for the backdrop. */
  backdrop?: 'title' | 'deep_space' | 'nebula' | 'relay_field' | 'plain';
  /** Procedural 3D presentation, never the source of game rules or focus. */
  presentation3d?: Presentation3D;
  /** Text spoken when the screen is entered (speech only). */
  intro?: string;
  theatre?: TheatreScene;
  dockArt?: string;
}

export type ScreenFn = (app: App) => ScreenView;

interface Modal {
  id: string;
  title: string;
  body: string;
  menu: MenuNode[];
  /** Runs when the modal closes for any reason. */
  onClose?: () => void;
  focus?: string;
}

export class App {
  private localSettings: Settings;
  /** Endings and clues found across all of this player's expeditions. */
  readonly records: RecordStore;
  private hubDisplay: { highContrast: boolean; largeText: boolean; reducedMotion: boolean; highlight: string } | null = null;
  get settings(): Settings {
    const p = this.hubDisplay;
    const s = this.localSettings;
    return p ? {...s, highContrast: s.highContrast || p.highContrast, textSize: p.largeText ? 26 : s.textSize, reducedMotion: s.reducedMotion || p.reducedMotion} : s;
  }
  readonly speech: SpeechController;
  readonly scanner: ScanController | HubScanner | KeyboardController;
  readonly hubIntegrated = hubAvailable();
  readonly keyboardNavigation = this.hubIntegrated && keyboardEnabled(window);
  readonly input: InputController;
  readonly sfx: ArtAudio;
  readonly storage: Storage | undefined;

  private stillService = createCinematicStillService(document,import.meta.env.BASE_URL);
  private stillRequest = '';
  private stillEpoch = 0;
  private stillUrl: string | null = null;
  private stage: PresentationHost | null = null;
  private legacyLayout: HTMLElement | null = null;
  private theatreLayout: HTMLElement | null = null;
  private titleLayout: HTMLElement | null = null;
  private bridgeLayout: HTMLElement | null = null;
  private navigationLayout: HTMLElement | null = null;
  private crewLayout: HTMLElement | null = null;
  private engineeringLayout: HTMLElement | null = null;
  private journalLayout: HTMLElement | null = null;
  private dockLayout: HTMLElement | null = null;
  private combatLayout: HTMLElement | null = null;
  private stageElement: HTMLElement | null = null;
  private screen: ScreenFn;
  private screenId = '';
  private keyboardTrail: {id:string;focus:string|null;path:string[];page:number;parents:number[]}[] = [];
  private menuPath: string[] = [];
  private menuPage = 0;
  private parentMenuPages: number[] = [];
  private preferFocus: string | null = null;
  private entryMap = new Map<string, MenuEntry>();
  private modals: Modal[] = [];
  private busy = false;
  private lastBody = '';
  private lastMenuHtml = '';
  private lastScanbarHtml = '';
  /** View-only page state: never part of the expedition save or action reducer. */
  private displayMode: 'scene' | 'log' | 'status' | 'actions' = 'scene';
  private textPage = 0;
  private textPages = 1;
  private bodyPages: string[] = [];
  private bodyPageKey = '';
  private modalContentPages: string[] = [];
  private modalPageKey = '';
  private readerActive = false;
  private sideStoryPage = 0;
  private readerReturnFocus: string | null = null;
  private readerReturnPath: string[] = [];
  private readerReturnPage = 0;
  private dockReaderDetail = '';
  private currentView: ScreenView | null = null;
  private modalPage = 0;
  private modalPages = 1;
  private modalChoicePage = 0;
  private announceQueue: string[] = [];
  /** Subscribers for raw key events (input test screen). */
  rawListeners = new Set<(code: string, r: PressResult) => void>();
  /** Arbitrary per-screen UI memory (never authoritative game state). */
  ui: Record<string, unknown> = {};

  readonly root: HTMLElement;
  private els!: {
    status: HTMLElement;
    title: HTMLElement;
    body: HTMLElement;
    hint: HTMLElement;
    menuTitle: HTMLElement;
    menu: HTMLElement;
    scanbar: HTMLElement;
    live: HTMLElement;
    modalRoot: HTMLElement;
    layout: HTMLElement;
    backdrop: HTMLElement;
    main: HTMLElement;
  };

  constructor(root: HTMLElement, initial: ScreenFn, storage: Storage | undefined = safeStorage()) {
    this.root = root;
    if (this.keyboardNavigation) {
      // The shared input guard checks this marker before its capture listener.
      document.documentElement.setAttribute('data-scan-exclude','');
      document.documentElement.dataset.keyboardNavigation = 'true';
    }
    this.storage = browserProfileStorage(storage, window);
    this.records = new RecordStore(this.storage);
    const prm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.localSettings = loadSettings(this.storage, prm);
    if(this.hubIntegrated) this.localSettings = {...this.localSettings,...hubSettings()};
    this.speech = new SpeechController(() => ({
      enabled: this.settings.speechEnabled && !this.settings.muted,
      rate: this.settings.speechRate,
      volume: this.settings.speechVolume * this.settings.masterVolume,
    }));
    this.sfx = new ArtAudio(() => this.settings, () => this.speech.speaking);
    window.addEventListener('keydown', () => this.sfx.unlock(), {once:true, capture:true});
    window.addEventListener('pointerdown', () => this.sfx.unlock(), {once:true, capture:true});
    const scanHost: ScanHost = {
        scope: () => this.scopeEl(),
        activate: (el) => this.activateEl(el),
        speakText: (el) => this.speakTextFor(el),
        onStateChange: () => {
          this.paintScanbar();
          this.highlightNavigationRoute();
          this.updateDockSelection();
        },
        tick: (k) => this.sfx.play(k),
      };
    this.scanner = this.keyboardNavigation ? new KeyboardController(scanHost,this.speech) : this.hubIntegrated ? new HubScanner(scanHost,()=>this.settings,text=>this.speech.ticket(text)) : new ScanController(scanHost,()=>this.settings,this.speech);
    this.input = new InputController(() => this.settings, {
      onCommand: (cmd, code) => this.onCommand(cmd, code),
      sharedGuard: this.hubIntegrated,
      nativeKeyboard: this.keyboardNavigation,
      onReverse: () => this.scanner.prev(),
      onCancel: () => {if(this.scanner instanceof HubScanner)this.scanner.cancelInput();},
      hubSpace: () => this.hubIntegrated && this.settings.inputMode==='one',
      onBrake: (down) => this.scanner instanceof HubScanner ? (down?this.scanner.brakePress():this.scanner.brakeRelease()) : false,
      onInputHold: (holding) => holding ? this.scanner.hold('input') : this.scanner.release('input'),
      onRaw: (code, r) => this.rawListeners.forEach((fn) => fn(code, r)),
      onOptional: (k) => this.onOptional(k),
    });
    this.screen = initial;
    this.buildShell();
    this.speech.onSpeakingChange = () => this.updateScanHint();
    this.legacyLayout = this.els.layout;
    this.stageElement = this.root.querySelector<HTMLElement>('#scene-zone')!;
    this.stage = new PresentationHost(this.stageElement);
    graphicsQuality()?.subscribe(()=>{if(this.currentView?.id==='settings')this.render();});
    this.applyDisplay();
    window.addEventListener('blur', () => {
      this.speech.cancel();
      this.scanner.hold('blur');
    });
    window.addEventListener('focus', () => {
      this.scanner.release('blur');
      if (!this.keyboardNavigation) this.scanner.refresh();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.scanner.hold('blur');
      else if (document.hasFocus()) this.scanner.release('blur');
    });
    window.addEventListener('resize', () => {
      // When a window is zoomed or a phone rotates, select the appropriate
      // fixed-screen composition without requiring a gameplay action or reload.
      if (!this.readerActive && !this.modals.length && this.currentView &&
          (this.currentView.id === 'title' || this.currentView.id === 'crew-talk' || this.currentView.id.startsWith('game-story-') || !!this.currentView.theatre || this.defaultDisplay(this.currentView) !== this.displayMode)) this.render();
      else if (this.readerActive) { this.paginateBody(); this.fitNarrativeType(); }
      if (this.modals.length) this.paginateModal();
    });
    if (!document.hasFocus()) this.scanner.hold('blur');
    this.installHubDisplay();
    if(this.hubIntegrated) hubSubscribe(()=>{this.localSettings={...this.localSettings,...hubSettings()};this.applyDisplay();this.sfx.refresh();this.render();});
  }

  // ---------------------------------------------------------------- shell

  private buildShell(): void {
    this.root.innerHTML = `
      <div class="backdrop" aria-hidden="true"></div>
      <div class="layout cockpit" id="layout">
        <header class="topbar bezel">
          <div class="brand" aria-hidden="true">
            <b>DEAD <span class="brand-signal">SIGNAL</span></b>
            <div class="brand-division">SCP FOUNDATION <span class="brand-divider">/</span> EXTRASOLAR ACTIVITIES DIVISION <span class="brand-divider">/</span> AD ASTRA PER ASPERA</div>
            <span class="brand-vessel">WAYFARER</span>
          </div>
          <div class="status" id="status" role="status" aria-live="off"></div>
        </header>
        <section class="scene-zone bezel" id="scene-zone" aria-hidden="true" hidden>
          <div class="scene-frame">
            <canvas id="scene-canvas"></canvas>
            <div class="scene-topline" aria-hidden="true"><span class="feed-signal"></span> EXTERNAL CAMERA <span class="scene-topline-right">VISUAL LINK</span></div>
            <div class="scene-overlay"><span class="scene-label">ACTIVE VIEW</span><strong id="scene-heading"></strong><span id="scene-subtitle"></span></div>
            <div id="combat-hud" class="combat-hud" hidden>
              <div class="combat-readout" data-ship="player">
                <div class="combat-readout-top"><b>WAYFARER</b><span id="combat-player-value"></span></div>
                <div class="combat-track" aria-hidden="true"><i id="combat-player-hull"></i></div>
                <div class="combat-track shield" aria-hidden="true"><i id="combat-player-shield"></i></div>
              </div>
              <div class="combat-readout" data-ship="enemy">
                <div class="combat-readout-top"><b>CONTACT</b><span id="combat-enemy-value"></span></div>
                <div class="combat-track" aria-hidden="true"><i id="combat-enemy-hull"></i></div>
                <div class="combat-track shield" aria-hidden="true"><i id="combat-enemy-shield"></i></div>
              </div>
            </div>
            <p id="scene-dialogue" class="scene-dialogue" hidden></p>
            <div class="scene-corner-tr" aria-hidden="true"></div>
            <div class="scene-corner-bl" aria-hidden="true"></div>
            <div class="scene-bottomline" aria-hidden="true"><span>WAYFARER / EXTERIOR FEED</span><span>LIVE 3D PRESENTATION</span></div>
          </div>
          <p id="scene-fallback" class="scene-fallback" hidden></p>
        </section>
        <main class="main bezel" id="main" tabindex="-1">
          <div class="vs-head"><span class="view-kicker" aria-hidden="true">SCP FOUNDATION / MISSION COMPUTER</span><h1 id="screen-title"></h1><span id="reader-page-count" aria-hidden="true"></span></div>
          <div id="screen-body" class="screen-body"></div>
        </main>
        <section class="panel bezel" id="panel" aria-labelledby="menu-title">
          <div class="console-head">
            <span class="lamp" aria-hidden="true"></span>
            <div class="console-titles"><span class="console-kicker" aria-hidden="true">COMMAND DECK / SELECT</span><h2 id="menu-title" class="menu-title"></h2></div>
            <span class="console-head-end" aria-hidden="true">CONFIRM TO EXECUTE</span>
          </div>
          <div class="hint" id="hint" hidden></div>
          <div id="menu" class="menu" role="group" aria-labelledby="menu-title"></div>
          <div id="scanbar" class="scanbar"></div>
        </section>
      </div>
      <div id="live" class="sr-only" aria-live="polite" aria-atomic="true"></div>
      <div id="modal-root"></div>`;
    const $ = (id: string) => this.root.querySelector<HTMLElement>('#' + id)!;
    this.els = {
      status: $('status'),
      title: $('screen-title'),
      body: $('screen-body'),
      hint: $('hint'),
      menuTitle: $('menu-title'),
      menu: $('menu'),
      scanbar: $('scanbar'),
      live: $('live'),
      modalRoot: $('modal-root'),
      layout: $('layout'),
      backdrop: this.root.querySelector<HTMLElement>('.backdrop')!,
      main: $('main'),
    };
    // Pointer / touch / Tab users: any visible enabled button works directly.
    this.root.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('button[data-id]');
      if (!btn || !this.scopeEl()?.contains(btn)) return;
      if (this.keyboardNavigation && btn.getAttribute('aria-disabled') === 'true') return;
      e.preventDefault();
      if (this.scanner.paused && btn.dataset.id !== '__pausescan') this.scanner.setPaused(false);
      this.scanner.follow(btn);
      this.activateEl(btn);
    });
    this.root.addEventListener('focusin', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-scan]');
      if (el) this.scanner.follow(el);
    });
  }

  /** Switch complete presentation roots; only the renderer's canvas host is shared. */
  private selectPresentation(view: ScreenView): boolean {
    const title = view.id === 'title' && !this.readerActive;
    const bridge = view.id === 'game-bridge' && !this.readerActive;
    const navigation = view.id === 'game-nav' && !this.readerActive;
    const dock = view.id === 'game-dock' && !this.readerActive;
    const combat = view.id === 'game-combat' && !this.readerActive;
    const journal = view.id === 'game-journal' && !this.readerActive;
    const engineering = view.id === 'game-ship' && !this.readerActive;
    const crew = (view.id === 'game-crew' || view.id === 'crew-talk') && !this.readerActive;
    // Match the stacked CONTENT01 layout. Keep compact and large-text fallbacks.
    const portraitPack = view.id.startsWith('game-enc-c01_') && this.settings.textSize < 26 &&
      window.matchMedia('(max-width:600px) and (min-height:760px) and (orientation:portrait)').matches;
    // With graphics off the theatre already expands the script across both columns.
    const wideText = this.settings.graphicsEnabled && view.id.startsWith('game-mission-') && this.settings.textSize >= 26 && window.innerWidth >= 900 && window.innerHeight >= 561;
    const use = !wideText && !!view.theatre && !this.readerActive && (portraitPack || (window.innerWidth >= 1101 && window.innerHeight >= 561) || (!!view.theatre.cinematic && this.settings.graphicsEnabled && window.innerWidth >= 900 && window.innerHeight >= 700));
    if (!this.legacyLayout || !this.stageElement) return false;
    if (use && !this.theatreLayout) this.theatreLayout = createEncounterTheatre();
    if (title && !this.titleLayout) this.titleLayout = createTitleTheatre();
    if (bridge && !this.bridgeLayout) this.bridgeLayout = createBridgeTheatre();
    if (navigation && !this.navigationLayout) this.navigationLayout = createNavigationTheatre();
    if (crew && !this.crewLayout) this.crewLayout = createCrewTheatre();
    if (engineering && !this.engineeringLayout) this.engineeringLayout = createEngineeringTheatre();
    if (journal && !this.journalLayout) this.journalLayout = createJournalTheatre();
    if (combat && !this.combatLayout) this.combatLayout = createCombatTheatre();
    if (dock && !this.dockLayout) this.dockLayout = createDockTheatre();
    const next = dock ? this.dockLayout! : combat ? this.combatLayout! : journal ? this.journalLayout! : engineering ? this.engineeringLayout! : crew ? this.crewLayout! : title ? this.titleLayout! : bridge ? this.bridgeLayout! : navigation ? this.navigationLayout! : use ? this.theatreLayout! : this.legacyLayout;
    if (next !== this.els.layout) {
      if (dock) next.querySelector('.dock-visual')!.prepend(this.stageElement);
      else if (combat) next.querySelector('.combat-visual')!.prepend(this.stageElement);
      else if (journal) next.querySelector('.journal-visual')!.prepend(this.stageElement);
      else if (engineering) next.querySelector('.engineering-visual')!.prepend(this.stageElement);
      else if (crew) next.querySelector('.crew-visual')!.prepend(this.stageElement);
      else if (title) next.querySelector('.title-visual')!.prepend(this.stageElement);
      else if (bridge) next.querySelector('.bridge-visual')!.prepend(this.stageElement);
      else if (navigation) next.querySelector('.navigation-visual')!.prepend(this.stageElement);
      else if (use) next.querySelector('.theatre-visual')!.prepend(this.stageElement);
      else next.querySelector('#main')!.before(this.stageElement);
      this.els.layout.replaceWith(next);
      const get = (id: string) => next.querySelector<HTMLElement>('#' + id)!;
      Object.assign(this.els, { layout: next, status: get('status'), title: get('screen-title'),
        body: get('screen-body'), main: get('main'), hint: get('hint'), menuTitle: get('menu-title'),
        menu: get('menu'), scanbar: get('scanbar') });
      this.lastMenuHtml = '';
      this.lastScanbarHtml = '';
      this.bodyPageKey = '';
    }
    return use;
  }

  private installHubDisplay(): void {
    try {
      if (window.parent === window || window.parent.location.origin !== location.origin ||
          !/^\/switch\/(?:index\.html)?$/.test(window.parent.location.pathname)) return;
    } catch { return; }
    window.addEventListener('message', e => {
      if (e.source !== window.parent || e.origin !== location.origin || e.data?.type !== 'switch-hub-display-settings-changed') return;
      const p = e.data.settings;
      if (!p || typeof p.highContrast !== 'boolean' || typeof p.largeText !== 'boolean' ||
          typeof p.reducedMotion !== 'boolean' || !['yellow','cyan','white','pink'].includes(p.highlight)) return;
      const next = {highContrast:p.highContrast,largeText:p.largeText,reducedMotion:p.reducedMotion,highlight:p.highlight};
      if (JSON.stringify(next) === JSON.stringify(this.hubDisplay)) return;
      this.hubDisplay = next;
      this.applyDisplay();
      this.bodyPageKey = '';
      this.modalPageKey = '';
      if (this.currentView) this.render();
      if (this.modals.length) this.paginateModal();
    });
    window.parent.postMessage({type:'switch-hub-display-settings-request'}, location.origin);
  }

  applyDisplay(): void {
    const html = document.documentElement;
    html.style.fontSize = `${this.settings.textSize}px`;
    html.classList.toggle('text-large', this.settings.textSize >= 26);
    html.classList.toggle('hc', this.settings.highContrast);
    html.classList.add('no-scroll');
    html.classList.toggle('reduce-motion', this.settings.reducedMotion);
    html.dataset.mode = this.settings.inputMode;
    if (this.hubDisplay) html.dataset.hubHighlight = this.hubDisplay.highlight;
  }

  private scopeEl(): HTMLElement | null {
    const top = this.els.modalRoot.lastElementChild as HTMLElement | null;
    return top ?? this.els.layout;
  }

  // ---------------------------------------------------------------- navigation

  go(screen: ScreenFn, opts: { focus?: string } = {}): void {
    this.screen = screen;
    this.screenId = '';
    this.preferFocus = opts.focus ?? null;
    this.render();
  }

  /** Group ids currently open in the action menu (presentation state only). */
  get openGroups(): readonly string[] {
    return this.menuPath;
  }

  /** Return to the top level of the current menu (e.g. after queueing a combat order). */
  resetMenu(focus: string | null): void {
    this.menuPath = [];
    this.parentMenuPages = [];
    this.menuPage = 0;
    this.preferFocus = focus;
  }

  get currentScreen(): ScreenFn {
    return this.screen;
  }

  /** Asynchronous decoration only: never re-render the menu or change focus/speech. */
  private syncMissionArt(scene: TheatreScene | undefined, art?: HTMLImageElement): void {
    const descriptor = this.settings.graphicsEnabled ? scene?.cinematic : undefined;
    const opts = {highContrast:this.settings.highContrast};
    const key = descriptor && art ? stillKey(descriptor,opts) : '';
    if(key === this.stillRequest && key) return;
    this.stillRequest=key;
    const epoch=++this.stillEpoch;
    if(this.stillUrl){URL.revokeObjectURL(this.stillUrl);this.stillUrl=null;}
    if(!descriptor || !art || !scene)return;
    art.src=scene.art;
    art.dataset.cinematic='loading';
    void this.stillService.get(descriptor,opts).then(still=>{
      if(epoch!==this.stillEpoch||!art.isConnected)return;
      if(still.missingPortraits.length){art.dataset.cinematic='fallback';return;}
      const url=URL.createObjectURL(still.blob);
      this.stillUrl=url;
      art.src=url;
      art.dataset.cinematic='ready';
    }).catch(()=>{
      if(epoch===this.stillEpoch&&art.isConnected)art.dataset.cinematic='fallback';
    });
  }

  /** Re-render the current screen, keeping focus and menu level where possible. */
  render(): void {
    const view = this.screen(this);
    this.sfx.scene(view.id);
    const previousView = this.currentView;
    let keyboardReturn: (typeof this.keyboardTrail)[number] | undefined;
    if (this.keyboardNavigation && previousView && previousView.id !== view.id && !this.modals.length) {
      const oldIndex = this.keyboardTrail.map(entry => entry.id).lastIndexOf(view.id);
      if (oldIndex >= 0) {
        keyboardReturn = this.keyboardTrail[oldIndex];
        this.keyboardTrail.splice(oldIndex);
      } else {
        this.keyboardTrail.push({id:previousView.id,focus:this.scanner.currentId,path:[...this.menuPath],page:this.menuPage,parents:[...this.parentMenuPages]});
        if (this.keyboardTrail.length > 48) this.keyboardTrail.shift();
      }
      // Returning from a saved expedition to the title should prefer Continue.
      if (view.id === 'title' && previousView.id === 'game-pause') keyboardReturn = undefined;
    }
    this.currentView = view;
    const entering = view.id !== this.screenId;
    if (entering) {
      if (view.id !== 'game-pause') delete this.ui.helpNotice;
      this.screenId = view.id;
      this.menuPath = keyboardReturn?.path ?? [];
      this.parentMenuPages = keyboardReturn?.parents ?? [];
      this.menuPage = keyboardReturn?.page ?? 0;
      this.readerActive = false;
      this.sideStoryPage = 0;
      this.displayMode = this.defaultDisplay(view);
      this.textPage = 0;
      this.lastBody = '';
      this.bodyPageKey = '';
    } else if (!this.readerActive) {
      const preferred = this.defaultDisplay(view);
      if (this.displayMode !== preferred) {
        this.displayMode = preferred;
        this.textPage = 0;
        this.lastBody = '';
      }
    }
    const theatre = this.selectPresentation(view);
    this.els.title.textContent = this.displayMode === 'status' ? 'Ship resources and condition' : view.title;
    this.root.dataset.screen = view.id;
    this.els.layout.dataset.screen = view.id;
    this.els.layout.dataset.transmission=String(!theatre && (view.id.startsWith('game-mission-') || view.id==='game-tactical-briefing' || (view.id==='game-debrief' && view.menuTitle==='Ending transmission')));
    this.els.layout.dataset.display = this.displayMode;
    this.els.layout.dataset.reader = String(this.readerActive);
    document.title = view.title === 'DEAD SIGNAL' ? 'DEAD SIGNAL' : `${view.title} — DEAD SIGNAL`;
    this.els.status.innerHTML = view.status ?? '';
    this.els.status.hidden = !view.status;
    // Screens without a ship (title, settings) drop the HUD bar entirely.
    const presentation = this.settings.graphicsEnabled && !(theatre && view.theatre?.cinematic) ? view.presentation3d : undefined;
    this.els.layout.classList.toggle('no-hud', !view.status && !presentation);
    this.els.layout.classList.toggle('has-3d', !!presentation);
    const bodyHtml = this.readerActive && this.displayMode === 'log' && this.dockReaderDetail ? this.dockReaderDetail : this.displayMode === 'status' && view.status
      ? statusReadingHtml(view.status, view.id === 'game-combat')
      : this.readerActive && this.displayMode === 'log' && view.hint
        ? `<p class="reader-hint"><strong>Hint:</strong> ${esc(view.hint)}</p>${view.body}`
        : view.body;
    if (bodyHtml !== this.lastBody) {
      this.lastBody = bodyHtml;
      this.bodyPageKey = '';
      // Reading navigation must not silently jump back to page one when a
      // presentation-only screen refresh changes the backing markup.
      if (!this.readerActive) this.textPage = 0;
    }
    if (!theatre && !this.els.layout.matches('.title-theatre,.bridge-theatre,.navigation-theatre,.crew-theatre,.engineering-theatre,.journal-theatre,.combat-theatre,.dock-theatre')) syncAaaShell(this.els.layout, view.id, this.readerActive);
    else if (theatre) {
      const art = this.els.layout.querySelector<HTMLImageElement>('.theatre-art')!;
      const portrait = this.els.layout.querySelector<HTMLImageElement>('.theatre-person')!;
      const scene = view.theatre!;
      this.els.layout.dataset.packScene = String(view.id.startsWith('game-enc-c01_'));
      this.els.layout.dataset.resolved = String(view.id.endsWith('-done'));
      this.els.layout.dataset.missionArt=String(!!scene.cinematic);
      if(scene.cinematic && this.settings.graphicsEnabled)this.syncMissionArt(scene,art);
      else {this.syncMissionArt(undefined);delete art.dataset.cinematic;if (art.getAttribute('src') !== scene.art) art.src = scene.art;}
      if(scene.cinematic && !this.settings.graphicsEnabled)art.hidden=true;else art.hidden=false;
      if (scene.portrait && portrait.getAttribute('src') !== scene.portrait) portrait.src = scene.portrait;
      portrait.hidden = !scene.portrait;
      this.els.layout.dataset.portrait = String(!!scene.portrait);
      this.els.layout.querySelector<HTMLElement>('.theatre-contact')!.textContent = scene.speaker ?? 'External transmission';
      this.els.layout.querySelector<HTMLElement>('.theatre-alerts')!.textContent = scene.alerts || 'Wayfarer · no critical alerts';
    }
    if(this.els.layout.matches('.dock-theatre')){
      const art=this.els.layout.querySelector<HTMLImageElement>('.dock-art')!;
      if(view.dockArt&&art.getAttribute('src')!==view.dockArt)art.src=view.dockArt;
    }
    if(!theatre)this.syncMissionArt(undefined);
    this.els.body.setAttribute('aria-label', this.displayMode === 'status' ? 'Ship resources and condition' : 'Mission text');
    if (this.readerActive && this.displayMode !== 'scene') {
      // The reading station is the authoritative paginated, fully navigable
      // text view. Gameplay retains its complete semantic source DOM so live
      // goal/result/plan state remains available even when the 3D scene is
      // the primary visual. Never paginate or destroy source markup while
      // actions are being selected.
      this.paginateBody();
    } else {
      if (this.els.body.innerHTML !== bodyHtml) this.els.body.innerHTML = bodyHtml;
      this.bodyPageKey = '';
      this.textPage = 0;
      this.textPages = 1;
      this.root.querySelector<HTMLElement>('#reader-page-count')!.textContent = '';
    }
    this.els.backdrop.dataset.backdrop = view.backdrop ?? 'deep_space';
    this.stage?.show(presentation, this.settings.reducedMotion);
    const helpNotice = view.id === 'game-pause' && this.ui.helpNotice === true;
    const hintOn = !!view.hint || helpNotice;
    this.els.hint.hidden = !hintOn;
    if (hintOn) this.els.hint.innerHTML = helpNotice
      ? '<strong>I need help, please!</strong>'
      : `<span class="hint-tag">Hint</span> ${esc(view.hint ?? '')}`;

    // The global 'Pause scanning' control is not part of any group, so it does not count here.
    const cap = this.els.layout.matches('.dock-theatre') && (window.innerHeight<=560 || window.innerWidth<=600) ? 4 : MAX_SCAN_GROUP;
    const choices = !this.readerActive && (view.id === 'crew-talk' || view.id.startsWith('game-story-')) ? this.sideStoryControls(view) : view.menu;
    const level = resolveLevel(this.readerActive ? this.readerControls(view) : choices,
      this.menuPath, this.menuPage, cap, this.readerActive ? 'READING STATION' : choices.some(node => node.id === 'story-page-next') ? 'Read the story' : view.menuTitle ?? 'Actions');
    const pathChanged = level.path.length !== this.menuPath.length;
    this.menuPath = level.path;
    this.parentMenuPages.length = Math.min(this.parentMenuPages.length,level.path.length);
    this.menuPage = level.page;
    this.els.menuTitle.textContent = level.title ?? 'Actions';
    this.entryMap = new Map();
    const html = this.menuHtml(level.entries, 'm', this.entryMap);
    if (html !== this.lastMenuHtml) {
      this.els.menu.innerHTML = html;
      this.lastMenuHtml = html;
    }
    const combatSummary = this.els.layout.querySelector<HTMLElement>('.combat-essentials');
    if (combatSummary) {
      const source = this.els.body.querySelector('.combat-essential-source');
      const summary = source?.innerHTML ?? '';
      if (combatSummary.innerHTML !== summary) combatSummary.innerHTML = summary;
    }
    this.paintScanbar();
    if (this.els.layout.matches('.bridge-theatre')) fitBridgeOverview(this.els.layout);
    this.fitNarrativeType();
    if (this.modals.length) {
      if(this.keyboardNavigation)this.els.layout.inert = true;
      return;
    }
    // Hub parking owns a new screen's starting point; only an explicit return
    // target overrides it. Standalone/keyboard keep the view's default focus.
    const prefer = this.preferFocus ?? keyboardReturn?.focus ??
      (entering && !(this.scanner instanceof HubScanner) ? view.focus ?? null : null);
    this.preferFocus = null;
    this.scanner.refresh({ prefer, reset: entering || pathChanged });
    this.highlightNavigationRoute();
    this.updateDockSelection();
    this.flushAnnouncements(entering ? view.intro : undefined);
  }



  /** Switching to reading mode replaces—not extends—the action list, preserving
   * existing 6-action menus and their tested positions. The player exits explicitly.
   */
  private defaultDisplay(view: ScreenView): 'scene' | 'log' | 'status' | 'actions' {
    // At phone width or very short viewports, the gameplay action keys occupy
    // their own screen. The 3D stage stays available through the reader station.
    if (view.id === 'crew-talk' || view.id.startsWith('game-story-')) return 'log';
    if ((view.id.startsWith('game-mission-') || view.id==='game-tactical-briefing' || (view.id==='game-debrief' && view.menuTitle==='Ending transmission')) && window.innerWidth > 600 && window.innerHeight <= 560) return 'log';
    if (window.innerHeight <= 560) return 'actions';
    // A real redesigned cockpit keeps the ship view and the choice keys
    // simultaneously visible on phones. Reading opens a separate report page.
    return view.presentation3d && this.settings.graphicsEnabled ? 'scene' : 'log';
  }

  /** Side stories keep their full scene before choices. The dedicated layout
   * reserves a stable text rectangle; if the source does not fit, turn real
   * semantic pages rather than clipping it or shrinking the configured text. */
  private sideStoryControls(view: ScreenView): MenuNode[] {
    const body = this.els.body;
    if (!body.clientHeight || !body.clientWidth) return view.menu;
    const indicator = this.root.querySelector<HTMLElement>('#reader-page-count')!;
    if (body.scrollHeight <= body.clientHeight + 1 && body.scrollWidth <= body.clientWidth + 1) {
      this.sideStoryPage = 0;
      return view.menu;
    }
    const pages = buildReadingPages(body, view.body);
    this.sideStoryPage = Math.max(0, Math.min(this.sideStoryPage, pages.length - 1));
    showReadingPage(body, pages[this.sideStoryPage], this.sideStoryPage, pages.length);
    indicator.textContent = `PAGE ${this.sideStoryPage + 1} / ${pages.length}`;
    const turn = (direction: -1 | 1) => {
      this.sideStoryPage += direction;
      this.render();
      this.readStoryPage();
    };
    const previous = action('story-page-previous', 'Previous story page', () => turn(-1));
    if (this.sideStoryPage < pages.length - 1) {
      return [
        action('story-page-next', 'Next story page', () => turn(1)),
        ...(this.sideStoryPage > 0 ? [previous] : []),
        ...view.menu.filter(node => node.id === 'story-later'),
      ];
    }
    return [...view.menu, ...(this.sideStoryPage > 0 ? [previous] : [])];
  }

  private readerControls(view: ScreenView): MenuNode[] {
    const story = this.isStoryReader(view);
    return [
      action('__reader-previous', 'Previous page', () => this.changeTextPage(-1), {
        enabled: this.displayMode !== 'scene' && this.textPage > 0,
        disabledReason: this.displayMode === 'scene' ? 'Return to text to turn pages.' : 'First page.',
      }),
      action('__reader-next', this.displayMode === 'scene' ? 'Next page' : `Next page (${Math.min(this.textPage + 2, this.textPages)}/${this.textPages})`,
        () => this.changeTextPage(1), {
          enabled: this.displayMode !== 'scene' && this.textPage < this.textPages - 1,
          disabledReason: this.displayMode === 'scene' ? 'Return to text to turn pages.' : 'Last page.',
        }),
      action('__reader-repeat', 'Read page aloud', () => this.displayMode === 'scene' ? this.changeDisplay('log') : this.readStoryPage(), {
        description: this.displayMode === 'scene' ? 'Open and read the mission text.' : undefined,
      }),
      ...(view.status ? [action('__reader-status', this.displayMode === 'status' ? (story ? 'Story text' : 'Mission text') : 'Ship status', () => this.changeDisplay(this.displayMode === 'status' ? 'log' : 'status'))] : []),
      ...(view.presentation3d ? [action('__reader-scene', this.displayMode === 'scene' ? (story ? 'Story text' : 'Mission text') : '3D view', () => this.changeDisplay(this.displayMode === 'scene' ? 'log' : 'scene'))] : []),
      action('__reader-close', 'Back to actions', () => this.closeReader()),
    ];
  }

  private fitNarrativeType(): void {
    const body = this.els.body;
    if (this.readerActive && this.displayMode === 'log') {
      const sheet = body.querySelector<HTMLElement>('.reader-sheet');
      const text = sheet?.querySelector<HTMLElement>('.reader-narrative-line,.reader-text-fragment');
      if (sheet && text && sheet.children.length === 1) fitStoryType(sheet, text);
      return;
    }
    if (!this.els.layout.matches('.encounter-theatre')) return;
    const panel = body.closest<HTMLElement>('.theatre-script');
    const text = body.querySelector<HTMLElement>('.opening-narrative,.dialogue-text > p:not(.speaker)');
    if (panel && text) {
      // Context is visual duplication only. The reader and TTS always use the
      // original active line. Add nearest complete paragraphs first.
      const history = this.currentView?.previousLines;
      if (history?.length && text.parentElement === body) {
        for (const line of [...history].reverse()) {
          const p = document.createElement('p');
          p.className = 'transmission-context';
          p.setAttribute('aria-hidden','true');
          p.textContent = line;
          body.insertBefore(p,body.querySelector('.transmission-context') ?? text);
          const box=body.getBoundingClientRect(), last=text.getBoundingClientRect();
          if (!body.clientHeight || body.scrollHeight>body.clientHeight+1 ||
              body.scrollWidth>body.clientWidth+1 || panel.scrollHeight>panel.clientHeight+1 ||
              last.bottom>box.bottom+1 || p.getBoundingClientRect().top<box.top-1) {
            p.remove();
            break;
          }
        }
      }
      if (panel.closest('[data-pack-scene="true"]') && window.innerWidth <= 600) {
        // Measure the whole scene, including any extra recruitment dialogue.
        const lines = Array.from(body.querySelectorAll<HTMLElement>('.dialogue-text p'));
        for (const line of lines) line.style.removeProperty('font-size');
        const base = parseFloat(getComputedStyle(text).fontSize);
        for (let size = base - 0.5; size >= 16 && body.scrollHeight > body.clientHeight + 1; size -= 0.5) {
          for (const line of lines) line.style.fontSize = size + 'px';
        }
        return;
      }
      fitStoryType(panel, text);
    }
  }

  private isStoryReader(view: ScreenView | null): boolean {
    return !!view && (view.id === 'game-journal' || view.id === 'game-combat' || view.id.startsWith('game-mission-') || view.id === 'game-debrief' || view.id === 'opening' || view.id === 'game-bridge' || view.id.startsWith('game-story-') || view.id === 'crew-talk' || view.id === 'game-captain-log' || view.id === 'game-navigation-log' || view.id === 'game-engineering-report' || view.id === 'game-trade-log' || view.id === 'game-crew-briefing' || view.id === 'game-tactical-briefing' || view.id === 'game-journal-archive' || view.id.startsWith('game-enc-'));
  }

  private readerPageText(): string {
    const page = this.els.body.querySelector<HTMLElement>('.reader-sheet');
    if (!page) return '';
    // Status contains paired labels and values in adjacent elements.
    if (this.displayMode === 'status') {
      const rows = Array.from(page.querySelectorAll('.reader-hazards,.gauge,.counter,.reader-text-fragment'));
      // Preserve the original casing, not the HUD's visual uppercase styling.
      if (rows.length) return rows.map(row => row.textContent?.trim()).filter(Boolean).join(' ');
    }
    return page.textContent?.trim() ?? '';
  }

  private narrateReaderPage(label: string): void {
    const text = this.displayMode === 'status' || this.displayMode === 'log'
      ? this.readerPageText() : '';
    this.announce(text ? `${label} ${text}` : label);
  }

  private openReader(): void {
    this.readerReturnFocus = this.scanner.currentId;
    this.readerReturnPath = [...this.menuPath];
    this.readerReturnPage = this.menuPage;
    this.readerActive = true;
    this.displayMode = 'log';
    this.menuPath = [];
    this.menuPage = 0;
    this.textPage = 0;
    this.lastBody = '';
    this.render();
    this.narrateReaderPage(`Reading station. Mission text page 1 of ${this.textPages}. Select Back to actions when finished.`);
  }

  private closeReader(): void {
    this.readerActive = false;
    this.displayMode = this.currentView ? this.defaultDisplay(this.currentView) : 'scene';
    this.menuPath = this.readerReturnPath;
    this.menuPage = this.readerReturnPage;
    this.dockReaderDetail = '';
    this.preferFocus = this.readerReturnFocus;
    this.readerReturnFocus = null;
    this.lastBody = '';
    this.render();
    this.announce('Game actions restored.');
  }

  private changeDisplay(mode: 'scene' | 'log' | 'status'): void {
    if (this.displayMode !== mode) {
      this.displayMode = mode;
      this.textPage = 0;
      this.lastBody = ''; // status and mission text are different content
    }
    this.render();
    this.narrateReaderPage(mode === 'scene' ? 'Three dimensional view.' :
      mode === 'status' ? `Ship status, page ${this.textPage + 1} of ${this.textPages}.` :
        `Mission text, page ${this.textPage + 1} of ${this.textPages}.`);
  }

  private readStoryPage(): void {
    const text = this.readerPageText();
    if (text) this.announce(text);
  }

  private changeTextPage(direction: -1 | 1): void {
    this.textPage = Math.max(0, Math.min(this.textPages - 1, this.textPage + direction));
    this.paginateBody();
    this.render();
    this.narrateReaderPage(`${this.displayMode === 'status' ? 'Ship status' : 'Mission text'}, page ${this.textPage + 1} of ${this.textPages}.`);
  }

  /** Each view is a real DOM page. No scrollbar position is used to move text.
   * Cache source-derived pages until the size, content or font actually changes.
   */
  private paginateBody(): void {
    const body = this.els.body;
    const indicator = this.root.querySelector<HTMLElement>('#reader-page-count');
    if (!body.clientWidth || !body.clientHeight) {
      if (indicator) indicator.textContent = '';
      return;
    }
    const key = [this.lastBody, body.clientWidth, body.clientHeight,
      this.settings.textSize, this.settings.highContrast].join('\u001f');
    if (key !== this.bodyPageKey) {
      this.bodyPages = buildReadingPages(body, this.lastBody);
      this.bodyPageKey = key;
    }
    this.textPages = this.bodyPages.length;
    this.textPage = Math.max(0, Math.min(this.textPage, this.textPages - 1));
    showReadingPage(body, this.bodyPages[this.textPage], this.textPage, this.textPages);
    body.setAttribute('data-current-page', String(this.textPage + 1));
    body.setAttribute('data-total-pages', String(this.textPages));
    if (indicator) indicator.textContent =
      this.textPages > 1 ? `PAGE ${this.textPage + 1} / ${this.textPages}` : '';
  }

  private menuHtml(entries: MenuEntry[], prefix: string, map: Map<string, MenuEntry>): string {
    return entries
      .map((e) => {
        // Ids must be unique on a screen: the scanner and activation both key on them.
        if (map.has(e.id)) console.error(`Duplicate menu id "${e.id}" on one screen.`);
        map.set(e.id, e);
        const enabled = e.kind === 'system' ? true : isEnabled(e);
        const reason = e.kind === 'system' ? undefined : disabledReasonOf(e);
        const danger = e.kind === 'action' && e.danger;
        const desc = e.description ?? '';
        // Visible commands stay brief at Benny's largest font; the full
        // label remains available to both switch speech and screen readers.
        const compactCombat: Record<string,string> = {
          'c-attack':'Attack', 'c-defend':'Defend', 'c-ops':'Ship',
          'c-tactics':'Tactics', 'c-commit':'Commit', 'c-plan':'Plan / Pause'
        };
        const compact = window.innerWidth <= 400 && this.settings.textSize >= 26 && e.id in compactCombat;
        const visibleLabel = compact ? compactCombat[e.id] : this.els.layout.matches('.dock-theatre') && prefix==='m' && e.kind==='action' ? e.shortLabel ?? e.label : e.label;
        const accessibleLabel = e.label + (e.kind === 'group' ? ', opens list' : '') +
          (!enabled && reason ? ', unavailable: ' + reason : '');
        const descId = `${prefix}-d-${e.id}`;
        const cls = ['act', e.kind === 'group' ? 'act-group' : '', e.kind === 'system' ? 'act-system' : '', danger ? 'act-danger' : '']
          .filter(Boolean)
          .join(' ');
        const extra = !enabled && reason ? `<span class="act-reason" title="${esc(reason)}">${compact ? 'Unavailable' : `Unavailable: ${esc(reason)}`}</span>` : '';
        const descHtml = desc ? `<span class="act-desc" id="${descId}">${esc(desc)}</span>` : '';
        const arrow = e.kind === 'group' ? '<span class="act-arrow" aria-hidden="true">›</span>' : '';
        return `<button type="button" class="${cls}" data-id="${esc(e.id)}" aria-label="${esc(accessibleLabel)}" data-speech-label="${esc(accessibleLabel)}" ${enabled ? 'data-scan' : this.keyboardNavigation ? 'aria-disabled="true" tabindex="-1"' : 'aria-disabled="true"'}
          ${desc ? `aria-describedby="${descId}"` : ''}><span class="act-marker" aria-hidden="true">▶</span><span class="act-text"><span class="act-label">${esc(visibleLabel)}</span>${descHtml}${extra}</span>${arrow}</button>`;
      })
      .join('');
  }

  private dockDetailTarget = '';
  private updateDockSelection(): void {
    if(!this.els.layout.matches('.dock-theatre'))return;
    const entry=this.entryMap.get(this.scanner.currentId??'');
    if(entry)this.dockDetailTarget=entry.id;
    if(!entry&&this.scanner.currentId==='__dock-details')return;
    const heading=this.els.layout.querySelector<HTMLElement>('.dock-selection-title')!;
    const text=this.els.layout.querySelector<HTMLElement>('.dock-selection-text')!;
    heading.textContent=entry?.label??'Choose a service';
    text.textContent=entry?.description??'Use the trading controls to inspect the available services.';
  }

  private highlightNavigationRoute(): void {
    if (this.els.layout.matches('.engineering-theatre')) {
      const active = this.scanner.currentId ?? '';
      let summary = 'Select a power, repair or hazard order to inspect its system.';
      this.els.body.querySelectorAll<HTMLElement>('[data-system]').forEach(room => {
        const id = room.dataset.system;
        const focused = active === 'pw-' + id || active.startsWith('pw-' + id + '-') || active === 'rp-' + id || active === 'hz-fire-' + id || active === 'hz-breach-' + id;
        room.classList.toggle('engineering-focused', focused);
        if (focused) summary = room.dataset.systemSummary ?? summary;
      });
      const caption = this.els.body.querySelector<HTMLElement>('.engineering-selection');
      if (caption && caption.textContent !== summary) caption.textContent = summary;
    }
    if (!this.els.layout.matches('.navigation-theatre')) return;
    const active = this.scanner.currentId ?? '';
    this.els.body.querySelectorAll<HTMLElement>('[data-route-node]').forEach(node => {
      const id = node.dataset.routeNode;
      node.classList.toggle('route-focused', active === 'nav-' + id || active === 'nav-' + id + '-thrust');
    });
  }

  private updateScanHint(): void {
    const sc = this.scanner;
    if (sc instanceof KeyboardController) return;
    const line = this.els.scanbar.querySelector<HTMLElement>('.mode-line');
    if (!line) return;
    const waiting = sc.autoScan && !sc.paused && !(sc instanceof HubScanner && sc.parked)
      && (sc.isHeld('speech') || (this.settings.holdScanForSpeech && this.speech.speaking));
    if (waiting) {
      if (line.dataset.normalHint === undefined) line.dataset.normalHint = line.textContent ?? '';
      line.textContent = 'Scan paused for speech. It resumes automatically.';
    } else if (line.dataset.normalHint !== undefined) {
      line.textContent = line.dataset.normalHint;
      delete line.dataset.normalHint;
    }
  }

  private paintScanbar(): void {
    const s = this.settings;
    const sc = this.scanner;
    let html = '';
    if (!this.readerActive && this.els.layout.matches('.dock-theatre')) {
      html += '<button type="button" class="act act-system act-small" data-id="__dock-details" data-scan><span class="act-text"><span class="act-label">Read selection</span></span></button>';
    }
    if (!this.readerActive && this.currentView?.body) {
      html += '<button type="button" class="act act-system act-small" data-id="__reader-open" data-scan>' +
        '<span class="act-text"><span class="act-label">' + (this.currentView?.id === 'settings' ? 'Read all settings' : this.currentView?.id === 'inputtest' ? 'Read switch test log' : this.currentView?.id === 'game-journal' ? 'Read full journal' : this.currentView?.id === 'opening' ? 'Read opening story' : this.currentView?.id.startsWith('game-enc-') ? 'Read scene and choices' : 'Read mission / status') + '</span></span></button>';
    }
    if (this.keyboardNavigation) {
      html += '<p class="mode-line">Keyboard: Tab / Shift+Tab moves. Enter or Space selects.</p>';
    } else if (s.inputMode === 'one') {
      if(sc instanceof HubScanner) html += '<p class="scan-paused" data-hub-park-status role="status" hidden></p>';
      // One persistent choice for manual pause and Hub Space Brake alike. It
      // stays in the scan list while paused, so Resume is always reachable.
      html += `<p class="scan-paused" data-scan-pause-status role="status"${sc.paused ? '' : ' hidden'}>Scanning paused. Press your switch to resume.</p>`;
      html += `<button type="button" class="act act-system act-small" data-id="__pausescan" data-scan><span class="act-marker" aria-hidden="true">${sc.paused ? '▶' : '❚❚'}</span><span class="act-text"><span class="act-label">${sc.paused ? 'Resume scanning' : 'Pause scanning'}</span></span></button>`;
      html += `<p class="mode-line">One switch: press your switch to choose the highlighted item. Scan ${(s.scanIntervalMs / 1000).toFixed(1)} s.</p>`;
    } else {
      html += `<p class="mode-line">Two switches: Next switch moves, Select switch chooses.</p>`;
    }
    // Do not compare browser-serialized innerHTML to source markup: boolean
    // attributes serialize differently, recreating the focused reading key on
    // every switch press and making it impossible to reach by scanning.
    if (this.lastScanbarHtml !== html) {
      this.lastScanbarHtml = html;
      const ids = (markup: string) => [...markup.matchAll(/data-id="([^"]+)"/g)].map(m => m[1]).join('\0');
      const existingPause = this.els.scanbar.querySelector<HTMLElement>('[data-id="__pausescan"]');
      if (existingPause && ids(this.els.scanbar.innerHTML) === ids(html)) {
        // Brake/pause changes only relabel this button. Updating it in place
        // keeps the scanner's element (and highlight) attached to the page.
        const label = existingPause.querySelector('.act-label');
        const marker = existingPause.querySelector('.act-marker');
        if (label) label.textContent = sc.paused ? 'Resume scanning' : 'Pause scanning';
        if (marker) marker.textContent = sc.paused ? '▶' : '❚❚';
        const status = this.els.scanbar.querySelector<HTMLElement>('[data-scan-pause-status]');
        if (status) status.hidden = !sc.paused;
        const mode = this.els.scanbar.querySelector('.mode-line');
        if (mode) mode.textContent = `One switch: press your switch to choose the highlighted item. Scan ${(s.scanIntervalMs / 1000).toFixed(1)} s.`;
      } else {
        const hadFocus = this.scanner.currentId === '__pausescan';
        this.els.scanbar.innerHTML = html;
        if (hadFocus) queueMicrotask(() => this.scanner.refresh({ prefer: '__pausescan' }));
      }
    }
    this.updateScanHint();
    const parkStatus=this.els.scanbar.querySelector<HTMLElement>('[data-hub-park-status]');
    if(parkStatus && sc instanceof HubScanner){parkStatus.hidden=!sc.parked;const message=sc.parked?'Parked. Press your switch to start scanning.':'';if(parkStatus.textContent!==message)parkStatus.textContent=message;}
  }

  // ---------------------------------------------------------------- activation

  private onCommand(cmd: SwitchCommand, _code: string): void {
    if (cmd === 'next') this.scanner.next();
    else this.scanner.select();
  }

  private onOptional(k: 'prev' | 'next' | 'back'): void {
    if (k === 'next') this.scanner.next();
    else if (k === 'prev') this.scanner.prev();
    else if (k === 'back') {
      if (this.modals.length) {
        this.closeModal();
      } else if (this.menuPath.length) {
        this.backLevel();
      }
    }
  }

  private backLevel(): void {
    const from = this.menuPath.pop();
    this.menuPage = this.parentMenuPages.pop() ?? 0;
    this.preferFocus = from ?? null;
    this.render();
  }

  private speakTextFor(el: HTMLElement): string {
    const label = el.dataset.speechLabel ?? el.querySelector('.act-label')?.textContent ?? el.textContent ?? '';
    const desc = el.querySelector('.act-desc')?.textContent ?? '';
    return joinSpoken([...this.announceQueue.splice(0), label, desc && this.settings.speakDescriptions ? desc : '']);
  }

  activateEl(el: HTMLElement): void {
    const id = el.dataset.id;
    if (!id || this.busy) return;
    if (id === '__pausescan') {
      const resume = this.scanner.paused;
      this.scanner.setPaused(!resume);
      this.announce(resume ? 'Scanning resumed.' : 'Scanning paused. Press your switch to resume.');
      return;
    }
    if (id === '__reader-open' && !this.modals.length) {
      this.openReader();
      return;
    }
    const inModal = this.modals.length > 0;
    if (inModal && id === '__modal-more') {
      this.modalChoicePage++;
      this.paintModal();
      this.scanner.refresh({reset:true});
      return;
    }
    if (inModal && (id === '__modal-previous' || id === '__modal-next')) {
      this.modalPage = Math.max(0, Math.min(this.modalPages - 1,
        this.modalPage + (id === '__modal-next' ? 1 : -1)));
      this.paginateModal();
      this.paintModal();
      this.scanner.refresh({prefer:id,reset:true});
      this.announce(`Message page ${this.modalPage + 1} of ${this.modalPages}.`);
      return;
    }
    if(id==='__dock-details'&&!inModal&&this.els.layout.matches('.dock-theatre')){
      const target=this.entryMap.get(this.dockDetailTarget);
      if(!target)return;
      this.dockReaderDetail='<h2>'+esc(target.label)+'</h2><p>'+esc(target.description??'')+'</p>';
      this.openReader();
      return;
    }
    const entry = inModal ? this.modalEntries.get(id) : this.entryMap.get(id);
    if (!entry) return;
    if (entry.kind === 'system') {
      if (entry.id === '__back') this.backLevel();
      else {
        this.menuPage += 1;
        this.render();
        this.scanner.refresh({ reset: true });
      }
      return;
    }
    if (!isEnabled(entry)) {
      this.sfx.play('blocked');
      this.announce(`${entry.label} is unavailable. ${disabledReasonOf(entry) ?? ''}`);
      return;
    }
    if (entry.kind === 'group') {
      if (inModal) return;
      this.parentMenuPages.push(this.menuPage);
      this.menuPath.push(entry.id);
      this.menuPage = 0;
      this.render();
      return;
    }
    void this.runAction(entry, inModal);
  }

  private async runAction(a: ActionItem, inModal: boolean): Promise<void> {
    if (a.confirm) {
      const ok = await this.confirm(a.confirm, !!a.danger);
      if (!ok) return;
    }
    this.busy = true;
    try {
      if (inModal) {
        // Closing via a choice: the choice's handler decides the outcome, not onClose.
        const top = this.modals[this.modals.length - 1];
        if (top) top.onClose = undefined;
        this.closeModal(false);
      }
      await a.handler();
    } catch (err) {
      console.error(err);
      this.announce('Something went wrong with that action. Your game was not changed.');
    } finally {
      this.busy = false;
    }
    if (!this.modals.length) this.render();
  }

  // ---------------------------------------------------------------- announcements

  /** Text for screen readers (live region) and, if enabled, speech before the next focus label. */
  announce(text: string): void {
    if (!text) return;
    this.els.live.textContent = '';
    // Re-set in a microtask so identical consecutive messages are still announced.
    queueMicrotask(() => (this.els.live.textContent = text));
    this.announceQueue.push(text);
    if (!this.busy && !this.modals.length) this.flushAnnouncements();
  }

  private flushAnnouncements(intro?: string): void {
    if (intro) this.announceQueue.unshift(intro);
    if (!this.announceQueue.length) return;
    if (!this.speech.active) {
      this.announceQueue = [];
      return;
    }
    if((this.scanner instanceof HubScanner || this.scanner instanceof KeyboardController) && !this.scanner.currentId){
      this.scanner.replay(joinSpoken(this.announceQueue.splice(0)));
    }else this.scanner.replay();
  }

  /** A deliberate communication request, independent of ordinary TTS/mute.
   * Keep the message visible as well as speaking it, and park the scan until
   * the help call finishes. No secondary input is required.
   */
  async callForHelp(): Promise<void> {
    const message = 'I need help, please! I need help, please!';
    this.ui.helpNotice = true;
    this.els.hint.hidden = false;
    this.els.hint.textContent = message;
    this.els.live.textContent = message;
    this.scanner.hold('speech');
    this.updateScanHint();
    try {
      if(this.hubIntegrated && !this.speech.offlineMode()){
        const ticket=hubHelp(message);
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([ticket.finished,new Promise<void>(resolve=>{
            timer=setTimeout(resolve,12000);
          })]);
        } finally {if(timer!==undefined)clearTimeout(timer);}
      }else await this.speech.speak(message, true);
    } finally {
      this.scanner.release('speech');
      this.updateScanHint();
    }
  }

  // ---------------------------------------------------------------- dialogs

  private modalEntries = new Map<string, MenuEntry>();

  openModal(m: Modal): void {
    if (this.keyboardNavigation) this.scanner.pushScope();
    if (!this.modals.length) this.els.layout.inert = true;
    else (this.els.modalRoot.lastElementChild as HTMLElement).inert = true;
    this.scanner.hold('modal');
    if (!this.keyboardNavigation) this.scanner.pushScope();
    this.modals.push(m);
    this.modalPage = 0;
    this.modalChoicePage = 0;
    this.modalPageKey = '';
    const el = document.createElement('div');
    el.className = 'modal-backdrop';
    el.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt-${esc(m.id)}" aria-describedby="mb-${esc(m.id)}">
      <h2 id="mt-${esc(m.id)}">${esc(m.title)}</h2>
      <div class="modal-body" id="mb-${esc(m.id)}">${m.body}</div>
      <div class="menu modal-menu" role="group" aria-label="${esc(m.title)} choices"></div></div>`;
    this.els.modalRoot.appendChild(el);
    this.paginateModal();
    this.paintModal();
    // Intrinsic-height confirmation choices can change the message rectangle.
    // Measure it again with the actual controls present before starting scan.
    if (m.id === 'confirm' && window.innerWidth <= 400) {
      this.paginateModal();
      this.paintModal();
    }
    this.scanner.release('modal');
    this.scanner.refresh({ prefer: m.focus ?? null, reset: true });
    if (this.speech.active) {
      const body = el.querySelector('.modal-body')?.textContent ?? '';
      this.announceQueue.unshift(`${m.title}. ${body}`);
      this.flushAnnouncements();
    }
  }

  private paintModal(): void {
    const m = this.modals[this.modals.length - 1];
    const el = this.els.modalRoot.lastElementChild as HTMLElement;
    this.modalEntries = new Map();
    const pager = this.modalPages > 1 ? [
      action('__modal-previous', 'Previous message page', () => undefined, {
        enabled:this.modalPage>0,disabledReason:'First page.',
      }),
      action('__modal-next', 'Next message page', () => undefined, {
        enabled:this.modalPage<this.modalPages-1,disabledReason:'Last page.',
      }),
    ] : [];
    const capacity = MAX_SCAN_GROUP-pager.length;
    const choices = m.menu.filter((n): n is ActionItem => n.kind === 'action');
    // Keep all dialog choices reachable, including on messages with many buttons.
    const pageSize = choices.length>capacity ? capacity-1 : capacity;
    const pages = Math.max(1,Math.ceil(choices.length/pageSize));
    this.modalChoicePage = (this.modalChoicePage%pages+pages)%pages;
    const shown = choices.slice(this.modalChoicePage*pageSize,(this.modalChoicePage+1)*pageSize);
    const more: ActionItem[] = pages>1 ? [action('__modal-more', `More choices (page ${this.modalChoicePage+1} of ${pages})`, () => undefined)] : [];
    const html = this.menuHtml([...shown,...more,...pager], 'x', this.modalEntries);
    el.querySelector('.modal-menu')!.innerHTML = html;
  }

  private paginateModal(): void {
    const el = this.els.modalRoot.lastElementChild as HTMLElement | null;
    const body = el?.querySelector<HTMLElement>('.modal-body');
    const m = this.modals[this.modals.length - 1];
    if (!body || !m || !body.clientWidth || !body.clientHeight) return;
    const key = [m.id, m.body, body.clientWidth, body.clientHeight,
      this.settings.textSize, this.settings.highContrast].join('\u001f');
    if (this.modalPageKey !== key) {
      this.modalContentPages = buildReadingPages(body, m.body);
      this.modalPageKey = key;
    }
    this.modalPages = this.modalContentPages.length;
    this.modalPage = Math.max(0, Math.min(this.modalPage, this.modalPages - 1));
    showReadingPage(body, this.modalContentPages[this.modalPage],
      this.modalPage, this.modalPages);
    body.setAttribute('aria-label', `Message page ${this.modalPage+1} of ${this.modalPages}`);
    body.dataset.currentPage = String(this.modalPage + 1);
    body.dataset.totalPages = String(this.modalPages);
    // Preserve a non-scrolling, read-only backing value for damaged-save
    // recovery and copy/export inspection. The player reads the separate
    // semantic pages; the full source field is hidden from focus and speech.
    // Do not throw away an exact recovery payload while paginating its view.
    if (m.body.includes('textarea') && !el?.querySelector('.modal-raw-source')) {
      const source = document.createElement('template');
      source.innerHTML = m.body;
      const input = source.content.querySelector('textarea[readonly]');
      if (input) {
        const backing = document.createElement('div');
        backing.className = 'modal-raw-source';
        backing.hidden = true;
        backing.setAttribute('aria-hidden', 'true');
        backing.append(input.cloneNode(true));
        el?.querySelector('.modal')?.append(backing);
      }
    }
  }

  updateModalBody(id: string, html: string): void {
    const el = this.els.modalRoot.lastElementChild as HTMLElement | null;
    const m = this.modals[this.modals.length - 1];
    if (!el || !m || m.id !== id) return;
    const b = el.querySelector('.modal-body');
    if (b) {
      m.body = html;
      this.modalPageKey = '';
      this.modalPage=0;
      this.paginateModal();
      this.paintModal();
      this.scanner.refresh();
    }
  }

  get modalOpen(): string | null {
    return this.modals[this.modals.length - 1]?.id ?? null;
  }

  closeModal(rerender = true): void {
    const m = this.modals.pop();
    if (!m) return;
    this.scanner.hold('modal');
    this.els.modalRoot.lastElementChild?.remove();
    this.modalPage=0;
    this.modalChoicePage=0;
    this.modalPageKey = '';
    if (!this.modals.length) this.els.layout.inert = false;
    else {
      (this.els.modalRoot.lastElementChild as HTMLElement).inert = false;
      this.paginateModal();
      this.paintModal();
    }
    this.scanner.popScope();
    m.onClose?.();
    this.scanner.release('modal');
    if (rerender) {
      if (this.modals.length) this.scanner.refresh();
      else this.render();
    }
  }

  /** Confirmation dialog. Cancel is listed first and focused by default. */
  confirm(spec: ConfirmSpec, danger = true): Promise<boolean> {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (v: boolean) => {
        if (settled) return;
        settled = true;
        resolve(v);
      };
      this.openModal({
        id: 'confirm',
        title: spec.title,
        body: `<p>${esc(spec.body)}</p>`,
        focus: 'confirm-cancel',
        onClose: () => finish(false),
        menu: [
          action('confirm-cancel', spec.cancelLabel ?? 'Cancel', () => finish(false), {
            description: 'Go back without changing anything.',
          }),
          action('confirm-ok', spec.confirmLabel, () => finish(true), { danger }),
        ],
      });
    });
  }

  /** Simple message dialog with one OK button. */
  message(title: string, bodyHtml: string, okLabel = 'OK'): Promise<void> {
    return new Promise((resolve) => {
      this.openModal({
        id: 'message',
        title,
        body: bodyHtml,
        onClose: () => resolve(),
        menu: [action('message-ok', okLabel, () => resolve())],
      });
    });
  }

  // ---------------------------------------------------------------- settings

  updateSettings(patch: Partial<Settings>): void {
    const prevMode = this.settings.inputMode;
    this.localSettings = sanitizeSettings({ ...this.localSettings, ...patch }, this.localSettings);
    if(this.hubIntegrated){hubUpdate(patch);this.localSettings={...this.localSettings,...hubSettings()};}
    saveSettings(this.storage, this.localSettings);
    this.sfx.refresh();
    this.applyDisplay();
    this.bodyPageKey = '';
    this.modalPageKey = '';
    if (!this.settings.speechEnabled) this.speech.cancel();
    if (prevMode !== this.settings.inputMode) this.scanner.setPaused(false);
    this.scanner.restartTimer();
    this.paintScanbar();
  }

  setBusy(b: boolean): void {
    this.busy = b;
    if (b) this.scanner.hold('resolving');
    else this.scanner.release('resolving');
  }

  play(s: Sfx): void {
    this.sfx.play(s);
  }
}

function safeStorage(): Storage | undefined {
  try {
    const s = window.localStorage;
    const k = '__ds_probe';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return undefined;
  }
}

