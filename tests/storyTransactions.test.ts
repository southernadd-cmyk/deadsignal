import {describe,it,expect} from 'vitest';
import {newGame,resolve} from '../src/engine/game';
import {freshDirector,directorChoose,directorDepart,directorEnterOptional,directorRouteContract,availableDirectorChoices} from '../src/engine/storyDirector';
import {aapaContractTransition} from '../src/content/aapaDialogue';
import {AAPA_ROUTE} from '../src/content/aapaRoute';
import {wrap,unwrap,validateState} from '../src/storage/save';
const start=(scene:string)=>{
 const s=newGame({seed:42,difficulty:'standard'});s.director=freshDirector();s.director.cursor.node=scene;return s;
};
const ids=(s:ReturnType<typeof start>)=>availableDirectorChoices(s).map(c=>c.id);
describe('SG06C committed narrative transactions',()=>{
 it('charges rescue exactly once and preserves passengers separately from crew',()=>{
  const s=start('ferryman.contact');const r=directorChoose(s,'ferryman.contact.1');
  expect(r.error).toBeNull();expect(r.state.inventory.supplies).toBe(s.inventory.supplies-2);
  expect(r.state.inventory.parts).toBe(s.inventory.parts-1);expect(r.state.crew).toEqual(s.crew);
  expect(r.state.director!.passengers).toEqual({count:7,status:'aboard'});
  expect(r.state.director!.facts).not.toContain('ferryman.transfer_confirmed');
  expect(directorChoose(r.state,'ferryman.contact.1').error).not.toBeNull();
  expect(unwrap(wrap(r.state)).state?.director).toEqual(r.state.director);
  s.ship.oxygen=4;expect(ids(s)).not.toContain('ferryman.contact.1');
 });
 it('never credits a tug request or salvage as a rescue',()=>{
  const s=start('ferryman.contact');
  for(const id of ['ferryman.contact.2','ferryman.contact.3','ferryman.contact.4']){
   const r=directorChoose(s,id);expect(r.error).toBeNull();
   expect(r.state.director!.passengers).toBeUndefined();
   expect(r.state.director!.facts).not.toContain('ferryman.rescue_committed');
  }
 });
 it('confirms passenger transfer only after real safe dock arrival',()=>{
  let s=start('ferryman.contact');s.sectorId=AAPA_ROUTE.id;s.nodeId='aapa:courier';s.visited=[s.nodeId];s.stats.route=[s.nodeId];
  s=directorChoose(s,'ferryman.contact.1').state;
  s=directorChoose(s,'ferryman.passenger.2').state;
  s=directorDepart(s,'ferryman.report.1');
  s=resolve(s,{type:'JUMP',to:'aapa:supply'}).state;
  expect(s.director!.passengers?.status).toBe('aboard');
  s=resolve(s,{type:'LEAVE'}).state;
  expect(s.director!.passengers?.status).toBe('transferred');
  expect(s.director!.facts).toContain('ferryman.transfer_confirmed');
  expect(ids(s)).toContain('golden.offer.2');
  expect(validateState(s)).toBeNull();
 });
 it('keeps purchases and contract release atomic and persistent',()=>{
  let s=start('golden.depart');s=directorEnterOptional(s,'05');
  const old={...s.inventory};s=directorChoose(s,'gift.offer.1').state;
  expect(s.inventory.scrap).toBe(old.scrap-2);expect(s.inventory.parts).toBe(old.parts+2);
  expect(s.storyHistory.events.some(e=>e.kind==='trade'&&e.subject==='gift.offer.1')).toBe(true);
  s=directorChoose(s,'gift.delivery.1').state;s=directorChoose(s,'gift.end.1').state;
  s.director!.cursor.node='vault.contract_gate';s=directorRouteContract(s);
  expect(s.director!.cursor.node).toBe('vault.gift');
  expect(aapaContractTransition(s)).toBeUndefined();
  const low=structuredClone(s);low.inventory.scrap=0;expect(ids(low)).not.toContain('vault.gift.2');
  const released=directorChoose(s,'vault.gift.2').state;
  expect(aapaContractTransition(released)).toBeUndefined(); // The actual release response takes precedence.
  expect(released.director!.facts).toContain('gift.released');expect(released.inventory.scrap).toBe(s.inventory.scrap-2);
  expect(validateState(released)).toBeNull();
 });
 it('requires functioning installed equipment and evidence, not ownership',()=>{
  const s=start('labyrinth.entry');s.equipment.cargo.wideband_scanner=1;
  expect(ids(s)).not.toContain('labyrinth.entry.1');
  s.equipment.utility='wideband_scanner';delete s.equipment.cargo.wideband_scanner;
  expect(ids(s)).toContain('labyrinth.entry.1');
  s.ship.systems.bridge.integrity=0;expect(ids(s)).not.toContain('labyrinth.entry.1');
  s.director!.cursor.node='labyrinth.audit';expect(ids(s)).not.toContain('labyrinth.audit.2');
  s.director!.facts.push('evidence.lotus_discrepancy');expect(ids(s)).toContain('labyrinth.audit.2');
 });
});
