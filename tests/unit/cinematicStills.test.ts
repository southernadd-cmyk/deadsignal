import {describe,it,expect,vi} from 'vitest';
import {newGame} from '../../src/engine/game';
import {cinematicDescriptor} from '../../src/engine/cinematic';
import {createStillCache,stillDimensions,stillKey,stillAlt,portraitAsset,type CinematicStill} from '../../src/presentation3d/cinematic-stills';
const start=()=>newGame({seed:42,difficulty:'story',mode:'aapa'});
const result=(size=4):CinematicStill=>({blob:new Blob(['x'.repeat(size)]),width:1280,height:720,alt:'test',missingPortraits:[]});
describe('CA07 cinematic still service',()=>{
 it('caps resolution and rejects invalid dimensions',()=>{
  expect(stillDimensions()).toEqual({width:1280,height:720});
  expect(stillDimensions({width:3200,height:1800})).toEqual({width:1600,height:900});
  expect(()=>stillDimensions({width:NaN})).toThrow();
 });
 it('uses correct local portrait URL and rejects arbitrary paths',()=>{
  expect(portraitAsset('/deadsignal/','portraits/mara.png')).toBe('/deadsignal/assets/portraits/mara.png');
  expect(portraitAsset('/','https://example.org/a.png')).toBeNull();
  expect(portraitAsset('/','portraits/../a.png')).toBeNull();
 });
 it('keys on state and rendering options',()=>{
  const s=start(),d=cinematicDescriptor(s)!;
  expect(stillKey(d)).toBe(stillKey(structuredClone(d)));
  expect(stillKey(d,{highContrast:true})).not.toBe(stillKey(d));
  expect(stillKey(d,{width:640})).not.toBe(stillKey(d));
  s.ship.hull--;
  expect(stillKey(cinematicDescriptor(s)!)).not.toBe(stillKey(d));
 });
 it('deduplicates active renders and caches successful stills',async()=>{
  const render=vi.fn(async()=>result()),cache=createStillCache(render);
  const d=cinematicDescriptor(start())!;
  const a=cache.get(d),b=cache.get(d);
  expect(a).toBe(b);await a;await cache.get(d);
  expect(render).toHaveBeenCalledTimes(1);expect(cache.size).toBe(1);
 });
 it('evicts least recently used entries within both bounds',async()=>{
  const cache=createStillCache(async()=>result(),2,8),d=cinematicDescriptor(start())!;
  await cache.get(d,{width:640});await cache.get(d,{width:800});await cache.get(d,{width:640});
  await cache.get(d,{width:960});expect(cache.size).toBe(2);expect(cache.bytes).toBe(8);
  const big=createStillCache(async()=>result(9),2,8);await big.get(d);expect(big.size).toBe(0);
 });
 it('does not cache failed or missing portrait renders',async()=>{
  const d=cinematicDescriptor(start())!,cache=createStillCache(async()=>{throw Error('failure')});
  await expect(cache.get(d)).rejects.toThrow('failure');expect(cache.size).toBe(0);
  const incomplete=createStillCache(async()=>({...result(),missingPortraits:['mara']}));
  await incomplete.get(d);expect(incomplete.size).toBe(0);
 });
 it('does not repopulate after clearing pending work',async()=>{
  let finish!:(v:CinematicStill)=>void;
  const cache=createStillCache(()=>new Promise(resolve=>{finish=resolve;}));
  const task=cache.get(cinematicDescriptor(start())!);await Promise.resolve();
  cache.clear();finish(result());await task;expect(cache.size).toBe(0);
 });
 it('accessible description uses actual living roster and injury state',()=>{
  const s=start();s.crew[0].status='dead';s.crew[1].status='down';s.crew[1].hp=0;
  const alt=stillAlt(cinematicDescriptor(s)!);
  expect(alt).not.toContain(s.crew[0].name);
  expect(alt).toContain(s.crew[1].name+' (incapacitated)');
  expect(alt).toContain(s.crew[2].name);
 });
});
