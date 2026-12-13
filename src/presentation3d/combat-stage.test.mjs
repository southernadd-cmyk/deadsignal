import {describe,it,expect} from 'vitest';
import {createCombatPlanningStage,createCombatResolutionStage} from './combat-stage.mjs';
import {combatPreset,sampleCombat} from './combat-replay.mjs';
describe('UI3D-01F combat stages',()=>{
 it('keeps authoritative health, intent and card links without replaying planning actions',()=>{
  const opts={enemy:{id:'raider',archetype:'raider'},health:combatPreset().initial,playerSystems:['engines','reactor'],enemySystems:['weapons'],intent:{targetSystem:'reactor',text:'[intent]'},cards:{attack:'enemy',defend:'player:shield',repair:'player:reactor',retreat:'player:engines',commit:'both',target:'enemy:weapons',bad:'enemy:medbay'},labels:{attack:'[a]',defend:'[d]',repair:'[r]',retreat:'[ret]',commit:'[c]',target:'[t]',bad:'[b]'}};
  const before=structuredClone(opts),s=createCombatPlanningStage(opts);
  expect(s).toEqual(createCombatPlanningStage(opts));expect(opts).toEqual(before);expect(s.combat).toBeUndefined();
  expect(s.objects.some(o=>o.name==='enemy-intent')).toBe(true);expect(s.intent.text).toBe('[intent]');
  expect(Object.keys(s.focusTargets)).toEqual(['attack','defend','repair','retreat','commit','target']);
  for(const t of Object.values(s.focusTargets))expect(s.objects.some(o=>o.name===t.object)).toBe(true);
 });
 it('does not invent intent, unavailable shields or unknown systems',()=>{
  const health=combatPreset().initial;health.player.shield=0;
  const s=createCombatPlanningStage({enemy:{id:'raider',archetype:'raider'},health,playerSystems:['fake'],cards:{a:'player:shield'},labels:{a:'[a]'}});
  expect(s.focusTargets).toEqual({});expect(s.objects.some(o=>o.name==='enemy-intent'||o.name==='player:fake'||o.name==='player:shield')).toBe(false);
 });
 it('resolution uses exact existing compiled events and final snapshots, no focus links',()=>{
  for(const name of ['victory','defence','retreat','enemy-flee','defeat','repair']){
   const replay=combatPreset(name),before=structuredClone(replay),s=createCombatResolutionStage({replay});
   expect(s.focusTargets).toEqual({});expect(s.combat.compiled.beats.map(b=>b.text)).toEqual(replay.events.map(e=>e.text));
   const f=sampleCombat(s,s.combat.compiled.duration);expect(f.finished).toBe(true);expect(f.state).toEqual(replay.events.at(-1).after);expect(replay).toEqual(before);
  }
 });
});
