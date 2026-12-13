/** Presentation-only source of truth. No random gameplay draws, actions or saved fields.
 * A renderer must never substitute a generic crew member for an absent character.
 * Cast is a roster overlay, not a claim that crew physically attended an NPC encounter.
 */
import { AAPA_EPISODES } from './episodeGraph';
import type { GameState } from './types';

export type SetKind = 'departure'|'courier'|'market'|'clinic'|'maintenance'|'registry'|'mine'|'crossing'|'archive'|'buoy'|'controller'|'bridge';
export type ShotKind = 'wide'|'portrait'|'detail'|'tableau';
export interface ArtDirection { set:SetKind; shot:ShotKind; palette:'cold'|'amber'|'neutral'|'emergency'; motif:string }
const direction=(set:SetKind,shot:ShotKind,palette:ArtDirection['palette'],motif:string):ArtDirection=>({set,shot,palette,motif});
const episodes:Record<string,ArtDirection>={
 '01':direction('departure','wide','cold','orbital berth'),
 '02':direction('courier','wide','emergency','distress lights'),
 '03':direction('market','tableau','amber','diagnostic hardware'),
 '04':direction('clinic','detail','neutral','paper letter'),
 '05':direction('market','detail','amber','spare assembly'),
 '06':direction('maintenance','wide','emergency','physical handrail'),
 '07':direction('registry','detail','neutral','disputed records'),
 '08':direction('clinic','portrait','neutral','offline interface'),
 '09':direction('mine','wide','amber','industrial settlement'),
 '10':direction('crossing','wide','cold','two vessels'),
 '11':direction('archive','tableau','amber','paper shelves'),
 '12':direction('buoy','wide','cold','listening array'),
 '13':direction('controller','wide','cold','three link indicators'),
 '14':direction('bridge','tableau','neutral','expedition journal'),
};
const beats:Record<string,ArtDirection>={
 'call.berth':direction('departure','wide','cold','docking collar'),
 'ferryman.passenger':direction('courier','detail','neutral','folded manifest'),
 'ferryman.tug':direction('courier','wide','cold','rescue coordinates'),
 'golden.install':direction('market','detail','amber','utility mount'),
 'lotus.witness':direction('clinic','portrait','neutral','clinical consultation'),
 'labyrinth.workers':direction('maintenance','tableau','emergency','access door'),
 'labyrinth.audit':direction('maintenance','detail','amber','shift book'),
 'other.memorial':direction('registry','detail','neutral','recording terminal'),
 'broken.revoke':direction('clinic','detail','neutral','local stop control'),
 'mine.trade':direction('mine','tableau','amber','memorial wall'),
 'shores.hearing':direction('crossing','tableau','neutral','communications console'),
 'shores.combat':direction('crossing','wide','emergency','tactical contact'),
 'shores.victory':direction('crossing','wide','cold','quiet crossing'),
 'shores.retreat':direction('bridge','wide','emergency','withdrawal'),
 'vault.dispatch':direction('archive','detail','amber','dispatch ledger'),
 'vault.liability':direction('archive','detail','amber','dated instructions'),
 'vault.contract_gate':direction('archive','detail','neutral','contract review'),
 'finale.test':direction('controller','detail','neutral','synthetic test console'),
 'finale.shutdown':direction('controller','detail','emergency','shutdown controls'),
};
export function cinematicDirection(sceneId:string):ArtDirection|null{
 const scene=AAPA_EPISODES.scenes.find(x=>x.id===sceneId);
 if(!scene)return null;
 const d=beats[sceneId]??episodes[scene.episode];
 return d?{...d}:null;
}
export function cinematicDescriptor(s:GameState){
 const sceneId=s.director?.cursor.node;
 if(!sceneId)return null;
 const art=cinematicDirection(sceneId);
 if(!art)return null;
 const scene=AAPA_EPISODES.scenes.find(x=>x.id===sceneId)!;
 // The roster strip represents current expedition personnel, not a staged away team.
 const cast=s.crew.filter(c=>c.status!=='dead').map(c=>({
  id:c.id,name:c.name,portrait:c.portrait,status:c.status,hp:c.hp,hpMax:c.hpMax,
  station:c.station,gear:s.equipment.gear[c.id]??null,
  pose:c.status==='down'?'resting' as const:'ready' as const,
  injured:c.hp<c.hpMax,
 }));
 // NPCs and historic casualties are not automatically cast into the live picture.
 const ship={name:s.ship.name,hull:s.ship.hull,hullMax:s.ship.hullMax,shield:s.ship.shield,
  fires:[...s.ship.fires],breaches:[...s.ship.breaches],weapon:s.equipment.weapon,
  utility:s.equipment.utility,upgrades:[...s.equipment.upgrades],
  systems:Object.fromEntries(Object.entries(s.ship.systems).map(([k,v])=>[k,{...v}]))};
 const resolution=s.director?.resolution;
 const context={sceneId,episode:scene.episode,location:s.nodeId,art,cast,ship,
  passengers:s.director?.passengers?.status==='aboard'?s.director.passengers.count:0,
  combat:s.combat?{id:s.combat.enemy.defId,hull:s.combat.enemy.hull,hullMax:s.combat.enemy.hullMax,shield:s.combat.enemy.shield}:null,
  links:resolution?.links??0,indexDisabled:resolution?.mode==='disable',
  resolution:resolution?.mode??null};
 // Full canonical JSON key (rather than a collision-prone short hash). Cosmetic renderer
 // may hash this independently for deterministic camera placement. Reading is side-effect free.
 return {...context,key:JSON.stringify([s.seed,context]),seed:s.seed};
}
export type CinematicDescriptor=NonNullable<ReturnType<typeof cinematicDescriptor>>;
