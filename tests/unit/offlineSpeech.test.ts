import {afterEach, describe, expect, it, vi} from 'vitest';
import {SpeechController} from '../../src/access/speech';

const remote={name:'Remote',lang:'en-GB',localService:false};
const local={name:'Local',lang:'en-GB',localService:true};
class Utterance {
  voice: unknown;
  volume?: number;
  rate?: number;
  onstart?:()=>void;
  onend?:()=>void;
  onerror?:()=>void;
  constructor(public text:string){}
}
function fixture({pin=true,online=true,voices=[remote,local],preferred=remote,enabled=true,hang=false}={}) {
  const utterances:Utterance[]=[];
  const hubSpeak=vi.fn(()=>({finished:Promise.resolve({reason:'end',started:true}),cancel:vi.fn()}));
  const hubCancel=vi.fn(),nativeCancel=vi.fn();
  const location={search:pin?'?hubOffline=1':'',pathname:'/deadsignal/'};
  const updateSettings=vi.fn();
  vi.stubGlobal('location',location);
  vi.stubGlobal('SpeechSynthesisUtterance',Utterance);
  vi.stubGlobal('window',{location,navigator:{onLine:online},SpeechSynthesisUtterance:Utterance,
    NarbeScanManager:{},NarbePlatform:{settings:{hasHubParent:()=>true}},
    NarbeVoiceManager:{getCurrentVoice:()=>preferred,speak:hubSpeak,cancel:hubCancel,updateSettings},
    speechSynthesis:{getVoices:()=>voices,cancel:nativeCancel,speak:(u:Utterance)=>{utterances.push(u);if(!hang)queueMicrotask(()=>{u.onstart?.();u.onend?.()});}}});
  const speech=new SpeechController(()=>({enabled,rate:1,volume:.3}));
  return {speech,utterances,hubSpeak,hubCancel,nativeCancel,updateSettings};
}
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers()});
describe('offline speech uses only an available local voice',()=>{
  it('on a pinned launch bypasses the Hub network route even while connected, keeping saved voice settings',async()=>{
    const f=fixture();
    expect(f.speech.offlineNotice()).toBe('Offline device voice (may vary).');
    await f.speech.speak('An offline announcement');
    expect(f.utterances).toHaveLength(1);
    expect(f.utterances[0].voice).toBe(local);
    expect(f.hubSpeak).not.toHaveBeenCalled();
    expect(f.hubCancel).not.toHaveBeenCalled();
    expect(f.updateSettings).not.toHaveBeenCalled();
    expect(f.speech.speaking).toBe(false);
  });
  it('keeps the selected local voice when possible, including forced Help with speech muted',async()=>{
    const other={name:'Other',lang:'en-US',localService:true};
    const f=fixture({enabled:false,voices:[remote,local,other],preferred:other});
    await f.speech.speak('Muted');
    expect(f.utterances).toHaveLength(0);
    await f.speech.speak('I need help',true);
    expect(f.utterances[0].voice).toBe(other);
    expect(f.utterances[0].volume).toBeGreaterThanOrEqual(.85);
    expect(f.hubSpeak).not.toHaveBeenCalled();
    expect(f.speech.speaking).toBe(false);
  });
  it('offline with only a remote voice releases ordinary and forced speech immediately',async()=>{
    const f=fixture({pin:false,online:false,voices:[remote]});
    const ticket=f.speech.ticket('Scan this')!;
    expect(await ticket.finished).toEqual({reason:'unavailable',started:false});
    await f.speech.speak('Help',true);
    expect(f.speech.statusText()).toBe('Offline speech unavailable. Text remains available.');
    expect(f.utterances).toEqual([]);
    expect(f.hubSpeak).not.toHaveBeenCalled();
    expect(f.speech.speaking).toBe(false);
  });
  it('a stalled available local voice is bounded, releases scan, and shows unavailable',async()=>{
    vi.useFakeTimers();
    const f=fixture({hang:true});
    const t=f.speech.ticket('Speech stalls')!;
    expect(f.speech.speaking).toBe(true);
    await vi.advanceTimersByTimeAsync(30000);
    expect(await t.finished).toEqual({reason:'timeout',started:false});
    expect(f.nativeCancel).toHaveBeenCalled();
    expect(f.speech.speaking).toBe(false);
    expect(f.speech.offlineNotice()).toMatch(/unavailable/);
  });
  it('normal online launch keeps the existing shared speech route',async()=>{
    const f=fixture({pin:false});
    expect(f.speech.offlineNotice()).toBe('');
    await f.speech.speak('Online');
    expect(f.hubSpeak).toHaveBeenCalledWith('Online',{force:false,completeUtterance:true});
    expect(f.utterances).toEqual([]);
    expect(f.speech.statusText()).toBe('Speech is on.');
  });
});
