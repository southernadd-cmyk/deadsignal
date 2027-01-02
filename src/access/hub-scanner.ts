import { revealConstrainedChoice } from './reveal-choice';
import type { ScanHost, HoldReason } from './scanner';
import type { Settings } from '../storage/settings';

type Ticket = { finished: Promise<unknown>; cancel(): void };
type State = { id: string | null; parked: boolean; braked: boolean };
type Choice = { id: string; el: HTMLElement };
type Controller = {
  open(items: Choice[], opts: {restoreId: string | null; startParked?: boolean}): void;
  setItems(items: Choice[]): void;
  getState(): State; step(direction: number): boolean; select(): boolean;
  brakePress(): boolean; brakeRelease(): boolean; setInputHeld(value: boolean): void;
  setSuspended(value: boolean): void; announceCurrent(text?: string): Ticket | undefined;
};
type ScanPrefs = {autoScan: boolean; scanInterval: number; inputSensitivity: number; spaceBrake: boolean; waitForSpeech: boolean; parking: string};
type VoicePrefs = {ttsEnabled: boolean; rate: number; volume: number};
type HubWindow = Window & {
  NarbeScanManager?: {getSettings(): ScanPrefs; createChoiceScan(options: object): Controller; subscribe(cb: () => void): void; updateSettings(patch: object): void};
  NarbeVoiceManager?: {getSettings(): VoicePrefs; getCurrentVoice?(): SpeechSynthesisVoice | null; speak(text: string, opts?: object): Ticket; cancel(): void; onSettingsChange(cb: () => void): void; updateSettings(patch: object): void};
  NarbeCommunicationSpeech?: {help(fallback:()=>Ticket,text:string): Ticket | undefined};
  NarbePlatform?: {settings: {hasHubParent(): boolean}};
};
const hub = () => window as HubWindow;
export function hubAvailable(): boolean {
  return typeof window !== 'undefined' && !!(hub().NarbeScanManager && hub().NarbeVoiceManager && (hub().NarbePlatform?.settings.hasHubParent() || location.pathname.startsWith('/bennyshub/')));
}
export function hubSettings(): Partial<Settings> {
  const p = hub().NarbeScanManager!.getSettings(), v = hub().NarbeVoiceManager!.getSettings();
  return {firstLaunchDone:true, inputMode:p.autoScan?'one':'two', scanIntervalMs:p.scanInterval,
    firstDwellMs:p.scanInterval, debounceMs:p.inputSensitivity, oneSwitchKeys:['Enter','NumpadEnter'],
    nextKeys:['Space'],selectKeys:['Enter','NumpadEnter'],twoSwitchAutoAdvance:false,
    speechEnabled:v.ttsEnabled,speechRate:v.rate,speechVolume:v.volume,holdScanForSpeech:p.waitForSpeech};
}
export function hubSubscribe(cb: () => void): void {
  hub().NarbeScanManager!.subscribe(cb); hub().NarbeVoiceManager!.onSettingsChange(cb);
}
export function hubUpdate(p: Partial<Settings>): void {
  const scan: Record<string, unknown> = {}, voice: Record<string, unknown> = {};
  if(p.inputMode!==undefined)scan.autoScan=p.inputMode==='one';
  if(p.scanIntervalMs!==undefined)scan.scanSpeedIndex=Math.max(0,Math.min(4,Math.round(p.scanIntervalMs/1000)-1));
  if(p.debounceMs!==undefined){const values=[50,100,200,300];const requested=p.debounceMs;scan.inputSensitivityIndex=values.reduce((best,value,i)=>Math.abs(value-requested)<Math.abs(values[best]-requested)?i:best,0);}
  if(p.holdScanForSpeech!==undefined)scan.waitForSpeech=p.holdScanForSpeech;
  if(p.speechEnabled!==undefined)voice.ttsEnabled=p.speechEnabled;
  if(p.speechRate!==undefined)voice.rate=p.speechRate;
  if(p.speechVolume!==undefined)voice.volume=p.speechVolume;
  if(Object.keys(scan).length)hub().NarbeScanManager!.updateSettings(scan);
  if(Object.keys(voice).length)hub().NarbeVoiceManager!.updateSettings(voice);
}
export function hubDeviceVoice(): SpeechSynthesisVoice | null {
  try { return hubAvailable() ? hub().NarbeVoiceManager!.getCurrentVoice?.() ?? null : null; } catch { return null; }
}
export function hubSpeak(text: string, force=false): Ticket { return hub().NarbeVoiceManager!.speak(text,{force,completeUtterance:true}); }
/** The same-origin Hub owns the communication speaker and its worker assets.
 * Never create a separate worker in an externally hosted game. */
export function hubHelp(text:string): Ticket {
  const fallback=()=>hubSpeak(text,true);
  try {
    const parent=window.parent as HubWindow;
    if(parent!==window && parent.location.origin===location.origin && parent.NarbeCommunicationSpeech){
      return parent.NarbeCommunicationSpeech.help(fallback,text)??fallback();
    }
    return hub().NarbeCommunicationSpeech?.help(fallback,text)??fallback();
  }catch{return fallback();}
}
export function hubCancel(): void {hub().NarbeVoiceManager!.cancel();}
export class HubScanner {
  private controller: Controller | null = null;
  private holds = new Set<HoldReason>();
  private saved: (string|null)[] = [];
  private restore: string|null = null;
  private ids: string[] = [];
  private manualPause = false;
  private painting = false;
  private pointerAlign = false;
  constructor(private host: ScanHost, private settings: () => Settings, private speak: (text:string)=>Ticket|null) {}
  get autoScan(): boolean {return this.settings().inputMode==='one';}
  get currentId(): string|null {return this.controller?.getState().id??null;}
  get parked(): boolean {return !!this.controller?.getState().parked;}
  get braked(): boolean {return !!this.controller?.getState().braked;}
  get paused(): boolean {return this.manualPause || this.braked;}
  isHeld(reason?: HoldReason): boolean {return reason?this.holds.has(reason):this.holds.size>0;}
  items(): HTMLElement[] {
    return Array.from(this.host.scope()?.querySelectorAll<HTMLElement>('[data-scan]')??[]).filter(el=>el.getAttribute('aria-disabled')!=='true'&&!el.hidden&&!el.closest('[hidden]'));
  }
  current(): HTMLElement|null {return this.items().find(el=>el.dataset.id===this.currentId)??null;}
  private draw(item: Choice|null): void {
    this.painting=true;
    try {
      document.querySelectorAll('.is-scan-focus').forEach(el=>{if(el!==item?.el)el.classList.remove('is-scan-focus');});
      if(item){item.el.classList.add('is-scan-focus');if(document.activeElement!==item.el)item.el.focus({preventScroll:true});revealConstrainedChoice(item.el);}
      else if(document.activeElement instanceof HTMLElement && document.activeElement.matches('[data-scan]'))document.activeElement.blur();
      document.querySelectorAll('.is-hub-braked').forEach(el=>el.classList.remove('is-hub-braked'));
      if(item && this.braked)item.el.classList.add('is-hub-braked');
      this.host.onStateChange?.();
    }finally{this.painting=false;}
  }
  refresh(opts: {prefer?:string|null;reset?:boolean}={}):void {
    if(this.painting)return;
    const items=this.items().map(el=>({id:el.dataset.id!,el}));
    const ids=items.map(i=>i.id);
    const changed=ids.join('\0')!==this.ids.join('\0');
    if(!this.controller){
      this.suspended=false;
      this.controller=hub().NarbeScanManager!.createChoiceScan({
        choice:true,holdThreshold:600,badge:{update(){},destroy(){}},
        getId:(x:Choice)=>x.id,getLabel:(x:Choice)=>this.host.speakText(x.el),
        speak:(text:string)=>this.speak(text),onHighlight:(x:Choice|null)=>this.draw(x),
        onSelect:(x:Choice)=>{this.host.tick?.('select');this.host.activate(x.el);}
      });
    }
    const restore=this.restore;this.restore=null;
    // An explicit preferred choice (for example a dialog's safe Cancel) is a
    // restoration even when the scan list is being reset. Callers that want
    // Hub parking on a new screen pass no preference.
    const preferred=restore??opts.prefer??null;
    const validRestore=preferred!==null && ids.includes(preferred)?preferred:null;
    this.ids=ids;
    if(opts.reset||changed||preferred!==null&&preferred!==undefined){
      this.controller.open(items,{restoreId:validRestore,startParked:validRestore===null && this.autoScan && hub().NarbeScanManager!.getSettings().parking!=='off'});
    }else this.controller.setItems(items);
    this.syncHold();
  }
  pushScope():void {this.saved.push(this.currentId);this.ids=[];}
  popScope():void {this.restore=this.saved.pop()??null;this.ids=[];}
  next():void {this.controller?.step(1);}
  prev():void {this.controller?.step(-1);}
  select():boolean {if(this.manualPause){this.setPaused(false);return false;}return this.controller?.select()??false;}
  follow(el:HTMLElement):void {
    if(this.painting||this.pointerAlign||!el.dataset.id||el.dataset.id===this.currentId)return;
    this.pointerAlign=true;
    try{this.refresh({prefer:el.dataset.id});}finally{this.pointerAlign=false;}
  }
  setPaused(p:boolean):void {
    this.manualPause=p;
    if(!p && this.braked)this.controller?.brakeRelease();
    this.syncHold();this.host.onStateChange?.();
  }
  hold(reason:HoldReason):void {this.holds.add(reason);this.syncHold();}
  release(reason:HoldReason):void {this.holds.delete(reason);this.syncHold();}
  private suspended=false;
  private syncHold():void {
    const suspended=this.manualPause||[...this.holds].some(r=>r!=='input');
    if(suspended!==this.suspended){this.controller?.setSuspended(suspended);this.suspended=suspended;}
    this.controller?.setInputHeld(this.holds.has('input'));
  }
  cancelInput():void {this.controller?.setSuspended(true);this.suspended=true;this.holds.delete('input');this.syncHold();}
  brakePress():boolean {return this.controller?.brakePress()??false;}
  brakeRelease():boolean {return this.controller?.brakeRelease()??false;}
  stop():void {this.setPaused(true);}
  restartTimer():void {this.syncHold();}
  replay(text?:string):void {this.controller?.announceCurrent(text);}
}
