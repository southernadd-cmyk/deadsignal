/**
 * Read-only renderers for game state. Decorative visuals are aria-hidden; every
 * meaningful value also appears as text.
 */
import { CAMPAIGN, CAMPAIGN_ORDER } from '../content/campaign';
import { SECTORS } from '../content/sectors';
import { TRAITS, PERKS, INERT_TRAITS } from '../content/crew';
import { allHazards, freePower, hazardLabel, powerUsed, reactorCapacity, shieldCap, systemWorking, traitActive } from '../engine/core';
import { type Crew, type GameState, type SystemId, MAX_POWER, POWERED, SYSTEM_IDS, SYSTEM_NAMES, STATION_ROLE, type PoweredSystem } from '../engine/types';
import { asset, esc } from './html';

/** Normalised room rects (from ART03 wayfarer_cutaway_layout.json). Engine-owned. */
export const ROOM_LAYOUT: Record<SystemId, { x: number; y: number; w: number; h: number }> = {
  engines: { x: 0.1042, y: 0.0938, w: 0.1667, h: 0.3333 },
  reactor: { x: 0.2865, y: 0.0938, w: 0.1667, h: 0.3333 },
  weapons: { x: 0.4688, y: 0.0938, w: 0.1667, h: 0.3333 },
  bridge: { x: 0.651, y: 0.0938, w: 0.1667, h: 0.3333 },
  cargo: { x: 0.1042, y: 0.5729, w: 0.1667, h: 0.3333 },
  life_support: { x: 0.2865, y: 0.5729, w: 0.1667, h: 0.3333 },
  shields: { x: 0.4688, y: 0.5729, w: 0.1667, h: 0.3333 },
  medbay: { x: 0.651, y: 0.5729, w: 0.1667, h: 0.3333 },
};

/** Image with a labelled fallback if the file is missing. Decorative unless alt given. */
export function img(path: string, label: string, cls = '', alt = ''): string {
  return `<figure class="art ${cls}"><img src="${asset(path)}" alt="${esc(alt)}" ${alt ? '' : 'aria-hidden="true"'} onerror="this.parentElement.classList.add('art-missing')"><figcaption class="art-fallback" aria-hidden="true">${esc(label)}</figcaption></figure>`;
}

export function meter(value: number, max: number): string {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return `<span class="meter" aria-hidden="true"><span style="width:${pct}%"></span></span>`;
}

/** Ten-segment gauge bar (decorative; the value is also given as text). */
export function segments(value: number, max: number): string {
  const on = max > 0 ? Math.round((Math.max(0, value) / max) * 10) : 0;
  return `<span class="segs" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i${i < on ? '' : ' class="off"'}></i>`).join('')}</span>`;
}

/** The HUD: gauges for hull, shield and oxygen, LCD counters for stores, hazard alarms. */
export function statusBar(s: GameState): string {
  const sh = s.ship;
  const inv = s.inventory;
  const crewOk = s.crew.filter((c) => c.status === 'ok').length;
  const alive = s.crew.filter((c) => c.status !== 'dead').length;
  const low = (v: number, t: number) => (v <= t ? ' st-low' : '');
  const gauge = (label: string, v: number, max: number, cls: string) =>
    `<span class="st gauge ${cls}"><span class="st-l">${label}</span> <strong>${v}/${max}</strong>${segments(v, max)}</span>`;
  const counter = (label: string, val: string, cls = '') =>
    `<span class="st counter${cls}"><span class="st-l">${label}</span> <strong>${val}</strong></span>`;
  return [
    `<span class="vitals">`,
    gauge('Hull', sh.hull, sh.hullMax, `g-hull${low(sh.hull, 10)}`),
    gauge('Shield', sh.shield, shieldCap(s), 'g-shield'),
    gauge('Oxygen', sh.oxygen, sh.oxygenMax, `g-oxy${low(sh.oxygen, 3)}`),
    `</span>`,
    `<span class="counters">`,
    counter('Fuel', `${inv.fuel}`, low(inv.fuel, 1)),
    counter('Supplies', `${inv.supplies}`, low(inv.supplies, 1)),
    counter('Scrap', `${inv.scrap}`),
    counter('Parts', `${inv.parts}`),
    counter('Crew', `${crewOk}/${alive}`),
    `</span>`,
    ...allHazards(s).map((h) => `<span class="st st-low st-hz"><strong>Hazard: ${esc(hazardLabel(h.system, h.hazard))}</strong></span>`),
  ].join('');
}

export function goalLine(s: GameState): string {
  const sec = SECTORS[s.sectorId];
  const node = sec.nodes[s.nodeId];
  const part = s.campaign && CAMPAIGN[s.sectorId] ? ` (sector ${CAMPAIGN[s.sectorId].index + 1} of ${CAMPAIGN_ORDER.length})` : '';
  return `<p class="goal"><span class="tag">Goal</span> ${esc(sec.goal)}</p><p class="where"><span class="tag">Location</span> ${esc(node.name)} — ${esc(sec.name)}${part}. Jumps made: ${s.turn}.</p>`;
}

export function integrityText(n: number): string {
  return n >= 3 ? 'intact' : n === 0 ? 'DESTROYED' : `damaged (${n}/3)`;
}

/** Ship cutaway: decorative overlay on ART03, with power pips and crew initials. */
export function cutaway(s: GameState, highlight?: SystemId | null): string {
  const rooms = SYSTEM_IDS.map((id) => {
    const r = ROOM_LAYOUT[id];
    const sys = s.ship.systems[id];
    const crew = s.crew.filter((c) => c.station === id && c.status !== 'dead');
    const max = (MAX_POWER as Record<string, number>)[id] ?? 0;
    const pips = max ? Array.from({ length: max }, (_, i) => `<i class="${i < sys.power ? 'on' : ''}"></i>`).join('') : '';
    const state = sys.integrity === 0 ? 'dead' : sys.integrity < 3 ? 'hurt' : 'ok';
    const fire = s.ship.fires.includes(id);
    const breach = s.ship.breaches.includes(id);
    const fx = `${fire ? `<img class="room-fx fx-fire" src="${asset('fx/fire_static.png')}" alt="">` : ''}${breach ? `<img class="room-fx fx-breach" src="${asset('fx/hull_breach_static.png')}" alt="">` : ''}`;
    const detail = [SYSTEM_NAMES[id], `Integrity ${sys.integrity}/3`, max ? `Power ${sys.power}/${max}` : '', fire ? 'Fire' : '', breach ? 'Breach' : ''].filter(Boolean).join(' · ');
    return `<div data-system="${esc(id)}" data-system-summary="${esc(detail)}" class="room room-${state}${highlight === id ? ' room-hl' : ''}" style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%">
      ${fx}<span class="room-name">${esc(SYSTEM_NAMES[id])}${fire ? ' FIRE' : ''}${breach ? ' BREACH' : ''}</span>
      <span class="room-int">${'■'.repeat(sys.integrity)}${'□'.repeat(3 - sys.integrity)}</span>
      ${pips ? `<span class="room-pips">${pips}</span>` : ''}
      ${crew.map((c) => `<span class="room-crew${c.status === 'down' ? ' down' : ''}">${esc(c.name.split(' ')[0])}</span>`).join('')}
    </div>`;
  }).join('');
  return `<div class="cutaway" aria-hidden="true"><img src="${asset('ships/wayfarer_cutaway.png')}" alt="" onerror="this.style.display='none'">${rooms}</div>`;
}

/** Semantic equivalent of the cutaway: exact power use and assignments. */
export function systemsTable(s: GameState): string {
  const rows = SYSTEM_IDS.map((id) => {
    const sys = s.ship.systems[id];
    const max = (MAX_POWER as Record<string, number>)[id];
    const crew = s.crew.filter((c) => c.station === id && c.status !== 'dead').map((c) => `${c.name}${c.status === 'down' ? ' (incapacitated)' : ''}`);
    const power = max === undefined ? (id === 'reactor' ? `${powerUsed(s)}/${reactorCapacity(s)} in use` : 'none needed') : `${sys.power}/${max}`;
    const hz = [s.ship.fires.includes(id) ? 'ON FIRE' : '', s.ship.breaches.includes(id) ? 'BREACHED' : ''].filter(Boolean).join(', ');
    const working = (systemWorking(s, id) ? 'working' : sys.integrity === 0 ? 'destroyed' : 'offline (no power)') + (hz ? `; ${hz}` : '');
    return `<tr><th scope="row">${esc(SYSTEM_NAMES[id])}</th><td>${integrityText(sys.integrity)}</td><td>${power}</td><td>${working}</td><td>${esc(crew.join(', ') || '—')}</td></tr>`;
  }).join('');
  return `<table class="sys-table"><caption>Ship systems. Reactor: ${powerUsed(s)} of ${reactorCapacity(s)} power in use, ${freePower(s)} free.</caption>
    <thead><tr><th scope="col">System</th><th scope="col">Integrity</th><th scope="col">Power</th><th scope="col">State</th><th scope="col">Crew</th></tr></thead><tbody>${rows}</tbody></table>`;
}

export function crewStatusText(c: Crew): string {
  if (c.status === 'dead') return 'Dead';
  if (c.status === 'down') return `Incapacitated (rounds ${c.downRounds}/3, jumps ${c.downJumps}/2 before death)`;
  return 'Conscious';
}

export function crewCard(c: Crew, full = false): string {
  const skills = Object.entries(c.skills).map(([k, v]) => `${k} ${v}`).join(', ');
  const station = c.station ? `${SYSTEM_NAMES[c.station]} (${STATION_ROLE[c.station]})` : 'Standby';
  return `<article class="crew-card crew-${c.status}">
    ${img(c.portrait, c.name, 'portrait')}
    <div class="crew-info">
      <h3>${esc(c.name)} <span class="crew-role">— ${esc(c.role)}, level ${c.level}</span></h3>
      <p class="crew-line"><strong>${crewStatusText(c)}</strong>. HP ${c.hp}/${c.hpMax} ${meter(c.hp, c.hpMax)} Morale ${c.morale}/5. Fatigue ${c.fatigue}/5${c.fatigue >= 4 ? ' (too tired: skill bonuses off)' : ''}.</p>
      <p class="crew-line">Station: ${esc(station)}. XP ${c.xp}${c.pendingLevelUps ? ` — <strong>level-up ready</strong>` : ''}.</p>
      ${full ? `<p class="crew-line">Skills: ${esc(skills)}.</p><p class="crew-line">Trait: <strong>${esc(TRAITS[c.trait].name)}</strong> — ${esc(TRAITS[c.trait].text)}${INERT_TRAITS.includes(c.trait) ? ' (no effect yet: no route or anomaly has the authored details it reveals)' : traitActive(c) ? '' : c.status !== 'ok' ? ' (inactive while incapacitated)' : c.morale < 2 ? ' (inactive: morale below 2)' : ' (inactive: fatigue above 3)'}</p>${c.perks.length ? `<p class="crew-line">Perks: ${c.perks.map((p) => esc(PERKS[p].name)).join(', ')}.</p>` : ''}<p class="crew-bio">${esc(c.bio)}</p>` : ''}
    </div></article>`;
}

export function recentLog(s: GameState, n = 6): string {
  const items = s.log.slice(-n).reverse();
  return `<section class="logbox" aria-label="Ship's log"><h2 class="h-small">Ship's log</h2><ol>${items.map((l) => `<li class="tone-${l.tone}${l.speaker ? ' voice-line' : ''}">${esc(l.text)}</li>`).join('')}</ol></section>`;
}

/** The latest crew voice line, if it is the newest log entry: portrait, name and words. */
export function voiceLine(s: GameState): string {
  const l = s.log.at(-1);
  const c = l?.speaker ? s.crew.find((x) => x.id === l.speaker) : undefined;
  if (!l || !c) return '';
  const words = l.text.slice(l.text.indexOf(':') + 1).trim();
  return `<div class="dialogue voice-box">${img(c.portrait, c.name, 'portrait')}<div class="dialogue-text"><p class="speaker">${esc(c.name)}</p><p>${esc(words)}</p></div></div>`;
}

/** Decorative route map; the route list in the menu and table is the real interface. */
export function routeMap(s: GameState): string {
  const sec = SECTORS[s.sectorId];
  const known = new Set(s.visited.filter(id => !!sec.nodes[id]));
  known.add(s.nodeId);
  for (const id of [...known]) for (const e of sec.nodes[id].edges) known.add(e.to);
  const nodes = Object.values(sec.nodes).filter(n => known.has(n.id));
  const lines = nodes.flatMap((n) =>
    n.edges.filter(e => known.has(e.to)).map((e) => {
      const t = sec.nodes[e.to];
      const reach = n.id === s.nodeId;
      return `<line x1="${n.x * 100}" y1="${n.y * 60}" x2="${t.x * 100}" y2="${t.y * 60}" class="${reach ? 'reach' : ''}"/>`;
    }),
  );
  const dots = nodes.map((n) => {
    const cls = n.id === s.nodeId ? 'here' : s.visited.includes(n.id) ? 'seen' : '';
    return `<g data-route-node="${esc(n.id)}" class="${cls}"><circle cx="${n.x * 100}" cy="${n.y * 60}" r="${n.id === s.nodeId ? 2.6 : 1.8}"/><text x="${n.x * 100}" y="${n.y * 60 - 3.5}">${esc(n.label ?? n.name)}</text></g>`;
  });
  // Fit the discovered chart, rather than leaving empty space for undiscovered nodes.
  const xs=nodes.map(n=>n.x*100),ys=nodes.map(n=>n.y*60);
  const left=Math.min(...xs)-18,top=Math.min(...ys)-12;
  const width=Math.max(36,Math.max(...xs)-left+18),height=Math.max(24,Math.max(...ys)-top+10);
  return `<svg class="routemap" viewBox="${left} ${top} ${width} ${height}" aria-hidden="true">${lines.join('')}${dots.join('')}</svg>`;
}

export { POWERED, MAX_POWER };
export type { PoweredSystem };
