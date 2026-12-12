/** DS09-6 weapon and damage presentation; visual-only and deterministic. */
import { MeshBuilder, rgb } from './geometry.mjs';

// Every installed CONTENT04 weapon has its own silhouette, palette and firing rhythm.
// This is a graphics dictionary, never a weapon-damage or combat rules table.
export const WEAPON_STYLES = Object.freeze({
  pulse_laser:     { shape:'pulse',   colour:0xff9657, lanes:3, spread:.18, projectile:true },
  needle_laser:    { shape:'needle',  colour:0x8bffec, lanes:1, spread:0,   projectile:false },
  scatter_laser:   { shape:'scatter', colour:0xffdd80, lanes:5, spread:.36,projectile:false },
  ion_disruptor:   { shape:'ion',     colour:0xb89aff, lanes:2, spread:.16,projectile:false },
  piercing_rail:   { shape:'rail',    colour:0xffe2a6, lanes:1, spread:0,   projectile:true },
  salvage_cannon:  { shape:'slug',    colour:0xec965d, lanes:1, spread:0,   projectile:true },
  heavy_torpedo:   { shape:'torpedo', colour:0xff733c, lanes:1, spread:0,   projectile:true },
  arc_cutter:      { shape:'arc',     colour:0x58f9db, lanes:2, spread:.24,projectile:false },
  burst_driver:    { shape:'driver',  colour:0xffc775, lanes:4, spread:.12,projectile:true },
  phase_lance:     { shape:'lance',   colour:0xe98fff, lanes:1, spread:0,   projectile:false },
  breaker_beam:    { shape:'breaker', colour:0xff5e62, lanes:1, spread:0,   projectile:false },
  cold_spike:      { shape:'spike',   colour:0x93dafa, lanes:1, spread:0,   projectile:true },
});
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);

// Meshes are prebuilt once per combat scene, never inside a frame loop.
export function buildWeaponEffect(shape,colour) {
  const b=new MeshBuilder(),c=rgb(colour),white=rgb(0xf8f9ff),dark=rgb(0x333841);
  const line=(w,inner=false)=>{
    b.cylinder(-.5,.5,0,0,w,w,c,1,10);
    if(inner)b.cylinder(-.49,.49,0,0,w*.36,w*.36,white,1,8);
  };
  switch(shape) {
    case 'needle':line(.006,true);break;
    case 'scatter':line(.009);b.cylinder(-.35,.4,0,0,.003,.003,white,1,8);break;
    case 'ion':line(.012);for(let i=0;i<9;i++){const x=-.45+i*.11;const a=i*1.35;b.box([x,Math.sin(a)*.09,Math.cos(a)*.09],[.05,.09,.06],c,1)}break;
    case 'arc':for(let i=0;i<7;i++){const x=-.5+i/7,y=i%2?.045:-.055; b.cylinder(x,x+1/7,y,(i%3-1)*.02,.011,.011,c,1,6)}break;
    case 'lance':line(.017,true);b.hull(-.55,-.36,.028,.028,.018,.018,[0,0,0],white);break;
    case 'breaker':line(.044,true);for(let i=-1;i<=1;i++)b.cylinder(-.48,.48,i*.08,0,.006,.006,c,1,6);break;
    case 'pulse':b.hull(-.37,.25,.085,.065,.06,.05,[0,0,0],c);b.cylinder(-.45,-.35,0,0,.035,.045,white,1);break;
    case 'driver':b.hull(-.33,.33,.08,.07,.04,.04,[0,0,0],c);b.box([-.43,0,0],[.21,.06,.06],white,1);break;
    case 'rail':b.hull(-.5,.48,.12,.10,.015,.016,[0,0,0],c);for(let z of [-.18,.18])b.box([-.2,0,z],[.55,.035,.08],dark);break;
    case 'slug':b.hull(-.34,.38,.2,.13,.13,.09,[0,0,0],c);b.box([-.1,.16,0],[.42,.08,.33],dark);break;
    case 'torpedo':b.hull(-.47,.44,.14,.14,.005,.006,[0,0,0],c);for(let z of [-.17,.17])b.box([-.29,0,z],[.29,.08,.24],dark);b.cylinder(-.6,-.42,0,0,.06,.11,c,1);break;
    case 'spike':b.hull(-.46,.48,.14,.14,.008,.01,[0,0,0],c);for(let z of [-.13,.13])b.box([-.12,0,z],[.37,.035,.18],white,1);break;
    default:throw Error('Unknown weapon geometry '+shape);
  }
  return b.result();
}

export function buildWearEffect(kind) {
  const b=new MeshBuilder();
  if(kind==='scorch') {
    b.box([0,0,0],[.90,.08,.55],rgb(0x1e242a));
    b.box([.12,.052,-.08],[.48,.014,.24],rgb(0xaf5c32),.32);
    b.box([-.26,.058,.10],[.18,.015,.12],rgb(0xfa994f),.55);
  } else if(kind==='outage') {
    const c=rgb(0xff9072);
    // A central electrical-break flash makes this a complete authored mesh part.
    b.box([0,0,0],[.08,.12,.08],c,1);
    // Disabling a real subsystem earns a single non-lingering circuit-break effect.
    for(let ring of [0,1])for(let i=0;i<28;i++){
      const t=i*Math.PI/14,u=(i+1)*Math.PI/14;
      const at=(a,r)=>ring?[Math.sin(a)*r,Math.cos(a)*r,0]:[Math.cos(a)*r,0,Math.sin(a)*r];
      b.quad(at(t,.98),at(u,.98),at(u,.91),at(t,.91),c,1);
    }
  } else throw Error('Unknown hull wear effect '+kind);
  return b.result();
}

export function addWeaponObjects(add) {
  for(const [id,style] of Object.entries(WEAPON_STYLES)){
    const geo=buildWeaponEffect(style.shape,style.colour);
    for(let i=0;i<style.lanes;i++)add('live-weapon:'+id+':'+i,geo);
  }
  const scorch=buildWearEffect('scorch');
  for(let side of ['player','enemy'])for(let i=0;i<3;i++)add('scorch:'+side+':'+i,scorch);
  add('subsystem-outage',buildWearEffect('outage'));
}

export function sampleWeaponShot(beat,p,origin,target,set,orientation) {
  const style=WEAPON_STYLES[beat.weaponId];if(!style||p>=beat.impact)return false;
  const sign=beat.actor==='player'?1:-1,miss=beat.outcome==='miss';
  for(let lane=0;lane<style.lanes;lane++){
    const begin=.085+(style.projectile?lane*.032:0),end=beat.impact;
    if(p<=begin)continue;
    const progress=clamp((p-begin)/(end-begin)),spread=(lane-(style.lanes-1)/2)*style.spread;
    const a=[origin[0]+sign*2.6,origin[1]+.28+spread*.10,origin[2]+spread*.23];
    const b=[target[0]-sign*1.25,target[1]+.07+(miss?2:0)+spread*.78,target[2]+spread*.75];
    const name='live-weapon:'+beat.weaponId+':'+lane;
    const aim=orientation(a,b);
    if(style.projectile) {
      const eased=1-(1-progress)**1.35;
      set(name,lerp(a,b,eased),aim.rotation,style.shape==='torpedo'?1.18:style.shape==='slug'?1.15:.85);
    } else {
      const endPoint=lerp(a,b,Math.min(1,progress*2.5));
      const angle=orientation(a,endPoint);
      set(name,lerp(a,endPoint,.5),angle.rotation,angle.length);
    }
  }
  return true;
}

export function impactRecoil(beat,p,side) {
  if(beat.kind!=='shot'||side===beat.actor||p<beat.impact||beat.outcome==='miss')return null;
  const old=beat.before[side],now=beat.after[side];
  const hullLoss=Math.max(0,old.hull-now.hull),shieldLoss=Math.max(0,old.shield-now.shield);
  if(!hullLoss&&!shieldLoss)return null;
  const k=clamp((p-beat.impact)/(1-beat.impact));
  const severity=Math.min(1.1,3*hullLoss/old.hullMax+.5*shieldLoss/Math.max(1,old.shieldMax));
  const wave=Math.sin(2.4*Math.PI*k)*Math.exp(-3.5*k);
  const dir=side==='player'?-1:1;
  return { x:dir*(.15+.42*severity)*wave,
    y:(.12+.22*severity)*Math.abs(wave),
    roll:dir*(.07+.18*severity)*wave,
    scale:1-.015*severity*Math.abs(wave) };
}

export function wearLevel(hull,hullMax) {
  const fraction=1-clamp(hull/Math.max(1,hullMax));
  return [0.18,0.42,0.68].filter(limit=>fraction>=limit).length;
}

export function sampleHullWear(side,health,position,set) {
  if(health.status!=='active')return;
  const n=wearLevel(health.hull,health.hullMax),dir=side==='player'?1:-1;
  for(let i=0;i<n;i++){
    set('scorch:'+side+':'+i,
      [position[0]+dir*(-.55+i*.49),position[1]+.41+(i%2)*.06,position[2]+(i-1)*.48],
      [0,0,dir*(i-.5)*.17],.46+i*.07);
  }
}

export function sampleSubsystemOutage(beat,p,position,set) {
  if(beat.kind!=='shot'||!beat.systemDisabled||!beat.targetSystem||p<beat.impact)return;
  const k=clamp((p-beat.impact)/(1-beat.impact));
  set('subsystem-outage',position,[0,k*2,0],2.5*Math.sin(Math.PI*k));
}
