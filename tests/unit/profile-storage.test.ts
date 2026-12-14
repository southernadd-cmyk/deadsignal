import { describe, expect, it } from 'vitest';
import { profilePrefix, profileStorage } from '../../src/storage/profile';
import { SaveStore } from '../../src/storage/save';
import { defaultSettings, loadSettings, saveSettings } from '../../src/storage/settings';
import { newGame } from '../../src/engine/game';

function memory(): Storage {
 const m = new Map<string,string>();
 return {get length(){return m.size},key:i=>Array.from(m.keys())[i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,v)},removeItem:k=>{m.delete(k)},clear:()=>m.clear()};
}
const origin='https://example.com',a='a'.repeat(32),b='b'.repeat(32);
const prefix=(id:string)=>profilePrefix('?hubProfile='+id,true,origin,'/switch/',origin);
const fresh=(seed:number,tutorial=false)=>newGame({seed,difficulty:'standard',tutorial});
describe('profile-scoped expedition, tutorial, backups and settings',()=>{
 it('isolates every save path, preserves legacy, and permits explicit scoped recovery',()=>{
  const raw=memory(),legacy=new SaveStore(raw),s1=profileStorage(raw,prefix(a))!,s2=profileStorage(raw,prefix(b))!,p1=new SaveStore(s1),p2=new SaveStore(s2);
  expect(legacy.save('expedition',fresh(10))).toBe(true);
  expect(p1.has('expedition')).toBe(false);
  expect(p1.save('expedition',fresh(11))).toBe(true);
  expect(p1.save('expedition',fresh(12))).toBe(true);
  expect(p1.save('tutorial',fresh(13,true))).toBe(true);
  expect(p2.has('expedition')).toBe(false);
  expect(p2.has('tutorial')).toBe(false);
  expect(p2.loadBackup('expedition')).toBeNull();
  expect(p2.importRaw('expedition',p1.raw('expedition')!)).toBeNull();
  expect(p2.load('expedition').state?.seed).toBe(12);
  expect(p2.save('expedition',fresh(20))).toBe(true);
  expect(p2.loadBackup('expedition')?.seed).toBe(12);
  expect(p1.load('expedition').state?.seed).toBe(12);
  expect(p1.loadBackup('expedition')?.seed).toBe(11);
  expect(p1.load('tutorial').state?.seed).toBe(13);
  s1.setItem('deadsignal.save.expedition.current','corrupt');
  expect(p1.load('expedition').corrupt).not.toBeNull();
  expect(p1.restoreBackup('expedition')?.seed).toBe(11);
  expect(p2.load('expedition').state?.seed).toBe(20);
  expect(saveSettings(s1,{...defaultSettings(),musicVolume:0.1})).toBe(true);
  expect(saveSettings(s2,{...defaultSettings(),musicVolume:0.8})).toBe(true);
  expect(loadSettings(s1).musicVolume).toBe(0.1);
  expect(loadSettings(s2).musicVolume).toBe(0.8);
  expect(loadSettings(raw).musicVolume).toBe(defaultSettings().musicVolume);
  p1.clear('expedition');
  expect(p1.has('expedition')).toBe(false);
  expect(p1.loadBackup('expedition')).toBeNull();
  expect(p1.has('tutorial')).toBe(true);
  raw.setItem('narbe-scan-settings','shared');
  s1.clear();
  expect(s1.length).toBe(0);
  expect(p2.load('expedition').state?.seed).toBe(20);
  expect(legacy.load('expedition').state?.seed).toBe(10);
  expect(raw.getItem('narbe-scan-settings')).toBe('shared');
  expect(()=>s1.setItem('narbe-scan-settings','wrong')).toThrow();
 });
 it('fails closed for invalid launches, leaves non-opt-in hosts unchanged',()=>{
  const raw=memory();
  expect(profileStorage(raw,profilePrefix('',false,'','',origin))).toBe(raw);
  for(const invalid of [
   profilePrefix('?hubProfile='+a,false,origin,'/switch/',origin),
   profilePrefix('?hubProfile='+a,true,'https://elsewhere.example','/switch/',origin),
   profilePrefix('?hubProfile='+a,true,origin,'/other/',origin),
   profilePrefix('?hubProfile=bad',true,origin,'/switch/',origin),
   profilePrefix('?hubProfile='+a+'&hubProfile='+b,true,origin,'/switch/',origin),
  ]){expect(invalid).toBeNull();expect(profileStorage(raw,invalid)).toBeUndefined()}
 });
});
