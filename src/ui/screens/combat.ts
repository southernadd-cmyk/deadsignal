/** Combat screen: telegraphed intent, 2-CP planning with undo, projected result, commit. */
import { type MenuNode, action, group } from '../../access/menu';
import { ENEMIES } from '../../content/enemies';
import { aapaTacticalCue } from '../../content/aapaTactics';
import { aapaCombatHandoff } from '../../content/aapaDialogue';
import { SECTORS } from '../../content/sectors';
import { CP_PER_ROUND, cpUsed, evadeReduction, describeIntent, isAdaptive, orderCost, orderLabel, piercingShieldStops, projectRound, retreatFuelCost, visibleIntents, weaponDamage, weaponProblem } from '../../engine/combat';
import { consumableSummary, targetKind, usableConsumables } from '../../engine/consumables';
import { installedModule, installedWeapon, moduleProblem, moduleSummary, moduleUsesLeft, shotAgainst } from '../../engine/equipment';
import type { ModuleDef } from '../../content/equipment';
import { allHazards, freePower, hazardLabel, maxPowerFor, shieldCap } from '../../engine/core';
import { type FireTarget, type GameAction, type GameState, type Intent, type Order, type PoweredSystem, POWERED, SYSTEM_IDS, SYSTEM_NAMES } from '../../engine/types';
import type { App, ScreenView } from '../app';
import { asset, esc } from '../html';
import type { Session } from '../session';
import { cutaway, meter, statusBar, voiceLine } from '../views';
import { combatLines } from '../narrativeView';
import { powerEffect, setView } from './game';

export function combatScreen(app: App, session: Session, act: (a: GameAction) => boolean): ScreenView {
  const s = session.state;
  const c = s.combat!;
  const e = c.enemy;
  const def = ENEMIES[e.defId];
  const left = CP_PER_ROUND - cpUsed(c);
  const storyHandoff = aapaCombatHandoff(s) ?? (c.round === 1 ? s.encounter?.resultText ?? undefined : undefined);
  const tacticalCue = aapaTacticalCue(s);

  const queue = (o: Order, label: string, description: string): MenuNode => {
    const p = session.problem({ type: 'QUEUE', order: o });
    // Ids leave out the weapon: only one is ever installed, so scan paths stay the same.
    const idPart = o.kind === 'fire' ? { kind: o.kind, target: o.target } : o;
    return action(`o-${JSON.stringify(idPart).replace(/[^a-z0-9]+/gi, '-')}`, label, () => {
      if (act({ type: 'QUEUE', order: o })) {
        app.announce(`Queued: ${orderLabel(s, o)}. ${CP_PER_ROUND - cpUsed(session.state.combat!)} command points left.`);
        app.resetMenu(CP_PER_ROUND - cpUsed(session.state.combat!) <= 0 ? 'c-commit' : null);
      }
    }, { enabled: !p, disabledReason: p ?? undefined, description: `${orderCost(o)} CP. ${description}` });
  };

  // ---- Attack (the installed weapon; DS07b)
  const w = installedWeapon(s);
  const wp = w.effect.params;
  const { dmg, parts } = weaponDamage(s);
  const sd = wp.systemDamage;
  const targets: { t: FireTarget; text: string }[] = [
    { t: 'hull', text: 'Hull only: no system damage.' },
    ...(sd > 0
      ? ([
          { t: 'weapons', text: `Weapons (integrity ${e.systems.weapons}): on a hull hit, −${sd}. At 0 it cannot attack.` },
          { t: 'engines', text: `Engines (integrity ${e.systems.engines}): on a hull hit, −${sd}. At 0 it cannot flee.` },
          { t: 'shields', text: `Shields (integrity ${e.systems.shields}): on a hull hit, −${sd}. At 0 its shield collapses.` },
        ] as const)
      : []),
  ];
  const shot = shotAgainst(dmg, e.shield, w);
  const shotText = [
    shot.drained ? `drains ${shot.drained} shield` : '',
    shot.bypass ? `${shot.bypass} pierces` : '',
    `shield absorbs ${shot.absorbed}`,
    `hull takes ${shot.hullDamage}`,
  ].filter(Boolean).join(', ');
  const extras = [
    wp.ion ? (shot.hullDamage > 0 ? (c.intent.kind === 'attack' ? (c.intent.interruptible ? 'Ion: cancels this round\'s enemy attack.' : 'Ion: this attack cannot be interrupted.') : 'Ion: only cancels attacks, not this action.') : 'Ion: no hull damage, so no cancel.') : '',
    wp.parts ? `Uses ${wp.parts} spare part (you have ${s.inventory.parts}).` : '',
    wp.cooldown ? `Then cools down for ${wp.cooldown} round.` : '',
    wp.cp >= 2 ? 'Cannot be combined with Brace.' : '',
  ].filter(Boolean).join(' ');
  const wProblem = weaponProblem(s);
  const attack = group('c-attack', wProblem ? `Attack (${w.name} unavailable)` : `Attack (${w.name} ${dmg} damage)`, [
    ...targets.map(({ t, text }) =>
      queue({ kind: 'fire', target: t, weapon: w.id }, `Target ${t === 'hull' ? 'the hull' : `enemy ${t}`}`, `${dmg} damage (${parts.join(', ')}): ${shotText}. ${text} ${extras}`),
    ),
  ], wProblem ?? `${dmg} damage. Enemy shield ${e.shield}. ${extras}`);

  // ---- Defend
  // ---- Utility module (DS07b-2): defensive modules sit with Brace, the rest in Tactics.
  const mod = installedModule(s);
  const moduleNode = mod ? moduleMenu(s, mod, queue) : null;
  const defensive = mod?.effect.kind === 'incoming_reduce';

  const defend = group('c-defend', defensive ? `Defend, ${mod!.name}` : 'Defend', [
    queue({ kind: 'brace' }, 'Brace for impact', 'Reduces the next incoming attack by 3 this round.'),
    ...(defensive && moduleNode ? [moduleNode] : []),
    queue({ kind: 'evade' }, 'Evasive manoeuvre', `Needs powered engines and a conscious pilot. Reduces incoming damage by ${evadeReduction(s)}.`),
  ]);

  // ---- Ship operations
  const sources: (PoweredSystem | 'reserve')[] = [...(freePower(s) > 0 ? ['reserve' as const] : []), ...POWERED.filter((id) => s.ship.systems[id].power > 0)];
  const nm = (x: PoweredSystem | 'reserve') => (x === 'reserve' ? 'Reactor reserve' : SYSTEM_NAMES[x]);
  const divert = group('c-divert', 'Divert power', sources.map((from) => {
    const avail = from === 'reserve' ? freePower(s) : s.ship.systems[from].power;
    const dests: (PoweredSystem | 'reserve')[] = [...POWERED.filter((id) => id !== from && maxPowerFor(s, id) > s.ship.systems[id].power), ...(from !== 'reserve' ? ['reserve' as const] : [])];
    return group(`c-dv-${from}`, `From ${nm(from)} (${avail})`, dests.map((to) => {
      const room = to === 'reserve' ? 99 : maxPowerFor(s, to) - s.ship.systems[to].power;
      const amounts = [1, 2].filter((n) => n <= avail && n <= room);
      return group(`c-dv-${from}-${to}`, `To ${nm(to)}${to !== 'reserve' ? ` (${s.ship.systems[to].power}/${maxPowerFor(s, to)})` : ''}`, amounts.map((n) =>
        queue({ kind: 'divert', from, to, amount: n }, `Move ${n} power`, to === 'reserve' ? 'Frees power for later.' : `${SYSTEM_NAMES[to]} will be at ${s.ship.systems[to].power + n}: ${powerEffect(s, to, s.ship.systems[to].power + n)}`),
      ));
    }));
  }), `Move up to 2 power. ${freePower(s)} free in the reactor.`);

  const crewOk = s.crew.filter((x) => x.status === 'ok');
  const damaged = SYSTEM_IDS.filter((id) => s.ship.systems[id].integrity < 3);
  const repair = group('c-repair', 'Damage control (repair)', damaged.map((id) =>
    group(`c-rp-${id}`, `${SYSTEM_NAMES[id]} (${s.ship.systems[id].integrity}/3)`, crewOk.map((cr) =>
      queue({ kind: 'repair', system: id, crewId: cr.id }, `${cr.name}${cr.skills.engineering >= 2 ? ' (engineer, +1)' : ''}`, s.inventory.parts > 0 ? `Uses 1 spare part (${s.inventory.parts} left).` : c.patchUsed ? 'No parts left and the patch is used.' : 'No parts: a one-time patch (+1) this encounter.'),
    )),
  ), `${s.inventory.parts} spare parts.`);
  const hurt = s.crew.filter((x) => x.status !== 'dead' && x.hp < x.hpMax);
  const treat = group('c-treat', 'Treat crew', hurt.map((pt) =>
    group(`c-tr-${pt.id}`, `${pt.name} (${pt.status === 'down' ? 'INCAPACITATED' : `HP ${pt.hp}/${pt.hpMax}`})`, crewOk.filter((b) => b.id !== pt.id || pt.status === 'ok').map((by) =>
      queue({ kind: 'treat', patientId: pt.id, byId: by.id }, `Treated by ${by.name}`, 'Needs powered medbay. Restores 3 HP (+1 medic).'),
    )),
  ), 'Needs medbay power.');
  const hazards = allHazards(s);
  const hazardGroup = group('c-hazard', `Fires and breaches (${hazards.length})`, hazards.map((h) =>
    group(`c-hz-${h.hazard}-${h.system}`, hazardLabel(h.system, h.hazard), crewOk.map((cr) =>
      queue({ kind: 'control', system: h.system, hazard: h.hazard, crewId: cr.id }, `${h.hazard === 'fire' ? 'Put out' : 'Seal'}: ${cr.name}`, `No parts needed. ${h.hazard === 'fire' ? 'Stops the 1 integrity and 1 oxygen lost each round.' : 'Stops the 2 oxygen vented each round.'}`),
    )),
  ), 'Damage control: put out fires, seal breaches.');
  const itemsNode = combatItemsMenu(s, queue);
  const ops = group('c-ops', hazards.length ? `Ship operations (${hazards.length} hazard${hazards.length > 1 ? 's' : ''}!)` : 'Ship operations', [...(hazards.length ? [hazardGroup] : []), divert, repair, treat, ...(itemsNode ? [itemsNode] : [])], `Power, repairs, fires, treatment${itemsNode ? ', items' : ''}.`);

  // ---- Tactics
  const node = SECTORS[s.sectorId].nodes[s.nodeId];
  const tactics = group('c-tactics', mod && !defensive ? `Tactics, ${mod.name}` : 'Tactics', [
    ...(moduleNode && !defensive ? [moduleNode] : []),
    queue({ kind: 'scan' }, 'Tactical scan', 'Reveals the next two enemy intents and marks the enemy: +2 damage on your next shot before the end of next round.'),
    group('c-retreat', 'Retreat (2 CP)', node.edges.map((ed) =>
      queue({ kind: 'retreat', to: ed.to }, `Escape toward ${SECTORS[s.sectorId].nodes[ed.to].name}`, `Costs ${retreatFuelCost(s, ed)} fuel and the jump's supplies, only if you escape. You escape at the end of the round after the enemy acts. No salvage.`),
    ), 'Leave the fight along a route.'),
  ]);

  // ---- Commit and plan
  const proj = projectRound(s);
  const commit = action('c-commit', `Commit round ${c.round} (${cpUsed(c)}/${CP_PER_ROUND} CP planned)`, () => {
    app.setBusy(true);
    try {
      if (act({ type: 'COMMIT' })) {
        app.resetMenu(session.repeatableOrders() ? 'c-repeat' : null);
        const nextCue=aapaTacticalCue(session.state);
        if(nextCue)app.announce(nextCue);
      }
    } finally {
      app.setBusy(false);
    }
  }, {
    description: c.queued.length ? `Orders: ${c.queued.map((o) => orderLabel(s, o)).join('; ')}.` : 'No orders queued.',
    confirm: left > 0 ? { title: `Commit with ${left} unused command point${left > 1 ? 's' : ''}?`, body: `Unused command points are lost. Enemy will: ${c.intent.name}.`, confirmLabel: 'Commit anyway' } : undefined,
  });
  // Between rounds nothing is queued, so "Commit" would only skip a turn. If last round's
  // orders still work, that slot offers them again; skipping stays available under Plan.
  const again = session.repeatableOrders();
  const repeat = again && action('c-repeat', 'Repeat last orders', () => {
    if (session.repeatOrders()) {
      app.announce(`Queued again: ${again.map((o) => orderLabel(s, o)).join('; ')}. Nothing happens until you commit.`);
      app.resetMenu('c-commit');
    }
  }, { description: `${again.map((o) => orderLabel(s, o)).join('; ')}.` });
  const undoP = session.problem({ type: 'UNDO' });
  const plan = group('c-plan', 'Plan, pause', [
    ...(storyHandoff ? [action('c-repeat-handoff', 'Repeat combat transmission', () => app.announce(storyHandoff))] : []),
    ...(repeat ? [commit] : [
    action('c-undo', 'Undo last order', () => {
      act({ type: 'UNDO' });
      app.announce('Last order removed.');
    }, { enabled: !undoP, disabledReason: undoP ?? undefined }),
    action('c-clear', 'Clear all orders', () => act({ type: 'CLEAR_ORDERS' }), { enabled: !undoP, disabledReason: undoP ?? undefined }),
    ]),
    action('c-replay', 'Repeat last round report', () => app.announce(c.lastReport.join(' ') || 'No round resolved yet.')),
    action('c-inspect', tacticalCue?'Tactical briefing':'Inspect enemy', () => {
      if(tacticalCue){
        delete app.ui['mission:tactical-briefing'];
        setView(app,'tactical-briefing');
      }else app.announce(`${e.name}. Hull ${e.hull} of ${e.hullMax}, shield ${e.shield}. ${doctrine} Moves: ${moves}. Counterplay: ${def.counterplay}`);
    }, { description: tacticalCue?'Free: current intent, plan, last round and enemy intelligence.':'Hear its doctrine, moves and counterplay. Free.' }),
    action('c-pause', 'Pause menu', () => setView(app, 'pause')),
  ], repeat ? 'Commit no orders, report, inspect, pause.' : 'Undo, clear, report, inspect, pause.');

  const intents = visibleIntents(s);
  const adaptive = isAdaptive(e.defId);
  const intentHtml = intents
    .map((x, i) => `<li${i === 0 ? ' class="now"' : ''}><strong>${i === 0 ? 'This round' : `Round ${x.round}${adaptive ? ' (forecast, may change)' : ''}`}:</strong> ${esc(describeIntent(x.intent))}</li>`)
    .join('');
  const sysMax = (k: 'weapons' | 'engines' | 'shields') => Math.max(def.systems[k], e.systems[k]);
  const doctrine = adaptive
    ? 'Adaptive: at the start of each round it picks the move that suits the situation best, from the moves listed below. The current intent is fixed once shown; later rounds are forecasts.'
    : 'Fixed pattern: it repeats the same sequence of moves, so its future moves can be read exactly.';
  const moves = def.pattern.map((p) => `${p.name}${p.kind === 'attack' ? ` (${p.damage} at ${SYSTEM_NAMES[p.target!]}${(p.systemDamage ?? 1) > 1 ? `, −${p.systemDamage} integrity` : ''}${p.interruptible === false ? ', cannot be interrupted' : ''}${piercingShieldStops(s, def.id, p) === undefined ? '' : ', pierces shields'})` : ''}`).join('; ');
  const sh = s.ship;
  const pe = proj.state.combat?.enemy;
  const pct = (v: number, m: number) => `${m > 0 ? Math.round((Math.max(0, v) / m) * 100) : 0}%`;
  const plate = (name: string, hull: number, hullMax: number, shield: number, shieldMax: number) =>
    `<div class="bplate"><div class="nm"><b>${esc(name)}</b> <span>${hull}/${hullMax} · SH ${shield}</span></div><div class="bar"><i class="hp" style="width:${pct(hull, hullMax)}"></i></div><div class="bar"><i class="sh" style="width:${pct(shield, shieldMax)}"></i></div></div>`;
  // Order slots: one per command point; a 2-CP order fills both.
  const slots: string[] = c.queued.map((o, i) => `<li><b>${i + 1}</b> ${esc(orderLabel(s, o))}</li>`);
  for (let i = cpUsed(c); i < CP_PER_ROUND; i++) slots.push(`<li class="empty"><b>${slots.length + 1}</b> Empty: choose an order</li>`);
  const outcome = proj.state.phase === 'combat' && pe
    ? `your hull ${sh.hull} → ${proj.state.ship.hull}, enemy hull ${e.hull} → ${pe.hull}${proj.state.ship.oxygen === 0 ? ', oxygen runs out' : ''}`
    : proj.state.result?.outcome === 'defeat' ? 'the Wayfarer is lost' : 'this round ends the fight';
  const projLine = proj.state.phase === 'combat' && pe
    ? `If you commit: enemy hull <b>${e.hull} → ${pe.hull}</b> · your hull <b>${sh.hull} → ${proj.state.ship.hull}</b>`
    : 'If you commit: this round ends the fight';
  return {
    id: 'game-combat',
    title: `Combat — round ${c.round}`,
    menuTitle: 'Tactical orders',
    status: statusBar(s),
    backdrop: 'nebula',
    intro: [storyHandoff,tacticalCue].filter(Boolean).join(' ')||undefined,
    body: `
      <p class="combat-essential-source"><strong>CP:</strong> ${left} left · <strong>Enemy:</strong> ${esc(intentBrief(c.intent))} · <strong>If you commit:</strong> ${outcome}</p>
      <section class="combat-contact"><h2>${esc(e.name)}</h2>${storyHandoff ? `<p class="combat-story-handoff">${esc(storyHandoff)}</p>` : ''}${tacticalCue?`<p class="combat-tactical-story">${esc(tacticalCue)}</p>`:''}<p>Enemy hull ${e.hull}/${e.hullMax} · Shield ${e.shield}/${e.shieldMax}</p><p>Wayfarer hull ${sh.hull}/${sh.hullMax} · Shield ${sh.shield}/${shieldCap(s)} · Oxygen ${sh.oxygen}/${sh.oxygenMax}</p></section>
      <div class="battlefield">
        <section class="plan" aria-label="Your plan"><h2 class="h-small">Your plan: ${cpUsed(c)}/${CP_PER_ROUND} command points</h2><ol class="slots">${slots.join('')}</ol></section>
        <section class="telegraph intent" aria-label="Enemy intent"><h2 class="h-small">Enemy intent</h2><ul>${intentHtml}</ul></section>
        <div class="bf-ships" aria-hidden="true">
          <div class="bship you">${plate('Wayfarer', sh.hull, sh.hullMax, sh.shield, shieldCap(s))}<img src="${asset('ships/wayfarer.png')}" alt=""><span class="shield-ring" style="opacity:${sh.shield / Math.max(1, shieldCap(s))}"></span></div>
          <div class="bvs">VS</div>
          <div class="bship them">${plate(e.name, e.hull, e.hullMax, e.shield, e.shieldMax)}<img src="${asset(def.sprite)}" alt=""><span class="shield-ring" style="opacity:${e.shield / Math.max(1, e.shieldMax)}"></span></div>
        </div>
        <p class="projection" aria-hidden="true">${projLine}</p>
      </div>
      <div class="doctrine"><p><strong>Doctrine.</strong> ${esc(doctrine)}</p><p><strong>Moves:</strong> ${esc(moves)}.</p><p><strong>Counterplay:</strong> ${esc(def.counterplay)}</p>${c.intent.reason ? `<p class="note">Why this move: ${esc(c.intent.reason)}</p>` : ''}</div>
      ${combatLines(s)}
      ${voiceLine(s)}
      <div class="combat-grid">
        <section class="cbox" aria-label="If you commit now"><h2 class="h-small amber">If you commit now</h2>${proj.state.ship.oxygen === 0 && proj.state.phase === 'combat' ? '<p class="warn"><strong>Warning:</strong> oxygen will be 0 after this round. Every conscious crew member loses 2 HP each round at 0 oxygen.</p>' : ''}<ul class="proj">${proj.lines.slice(1, 12).map((l) => `<li>${esc(l)}</li>`).join('')}</ul></section>
        <section class="cbox"><h2 class="h-small red">${esc(e.name)}</h2>
          <p>Hull ${e.hull}/${e.hullMax} ${meter(e.hull, e.hullMax)} Shield ${e.shield}/${e.shieldMax}</p>
          <p>Weapons ${e.systems.weapons}/${sysMax('weapons')}, engines ${e.systems.engines}/${sysMax('engines')}, shields ${e.systems.shields}/${sysMax('shields')}.${def.canFlee ? ` Flees at hull ${def.fleeHullThreshold} or less if its engines work.` : ' Never flees.'}</p>
          <p class="note">${esc(def.description)}</p>
          </section>
        <section class="cbox"><h2 class="h-small">Wayfarer</h2>
          <p>Hull ${sh.hull}/${sh.hullMax} ${meter(sh.hull, sh.hullMax)} Shield ${sh.shield}/${shieldCap(s)} Oxygen ${sh.oxygen}/${sh.oxygenMax}</p>
          ${hazards.length ? `<p class="warn">${hazards.map((h) => esc(hazardLabel(h.system, h.hazard))).join('. ')}.</p>` : ''}
          <p>Power: weapons ${sh.systems.weapons.power}, shields ${sh.systems.shields.power}, engines ${sh.systems.engines.power}, life support ${sh.systems.life_support.power}, medbay ${sh.systems.medbay.power}. ${freePower(s)} free.</p>
          <p>Crew: ${s.crew.filter((x) => x.status !== 'dead').map((x) => `${esc(x.name.split(' ')[0])} ${x.status === 'down' ? 'DOWN' : `${x.hp}hp`}${x.station ? ` @${esc(SYSTEM_NAMES[x.station])}` : ''}`).join(', ')}.</p></section>
        ${c.lastReport.length ? `<section class="logbox" aria-label="Last round"><h2 class="h-small">Last round</h2><ol>${c.lastReport.map((l) => `<li>${esc(l)}</li>`).join('')}</ol></section>` : ''}
      </div>
      <div class="viewport" style="margin-top:0.6rem">${cutaway(s, c.intent.target)}</div>`,
    focus: left <= 0 ? 'c-commit' : 'c-attack',
    menu: [attack, defend, ops, tactics, repeat ?? commit, plan],
  };
}

/** The enemy's next move in a few words, for the line that is always on screen. */
function intentBrief(it: Intent): string {
  if (it.kind === 'attack') return `${it.name}, ${it.damage} damage at ${SYSTEM_NAMES[it.target ?? 'bridge']}${it.hazard ? `, may start a ${it.hazard === 'fire' ? 'fire' : 'breach'}` : ''}${it.shieldStops === undefined ? '' : ', PIERCES SHIELDS'}`;
  if (it.kind === 'recharge') return `${it.name}, +${it.amount} shield, no attack`;
  return `${it.name}, no attack`;
}

type QueueFn = (o: Order, label: string, description: string) => MenuNode;

/**
 * The installed module's orders. Modules with no target are one key; the rest open a list
 * of valid targets. Every key's enabled state and reason come from the engine (canQueue),
 * so the menu never offers an order the engine would refuse.
 */
function moduleMenu(s: GameState, m: ModuleDef, queue: QueueFn): MenuNode {
  const p = m.effect.params;
  const id = `c-mod`;
  const left = moduleUsesLeft(s);
  const problem = moduleProblem(s);
  const label = `${m.name} (${left} use${left === 1 ? '' : 's'} left)`;
  const base = { kind: 'module' as const, module: m.id };
  const info = moduleSummary(m);
  const targetGroup = (items: MenuNode[], empty: string): MenuNode =>
    group(id, label, items.length ? items : [action('c-mod-none', empty, () => undefined, { enabled: false, disabledReason: empty })], problem ?? info);
  switch (m.effect.kind) {
    case 'repair_integrity':
      return targetGroup(
        SYSTEM_IDS.filter((x) => s.ship.systems[x].integrity < 3).map((x) =>
          queue({ ...base, system: x }, `Repair ${SYSTEM_NAMES[x]} (${s.ship.systems[x].integrity}/3)`, `+${p.amount} integrity, up to 3.${p.parts ? ` Uses ${p.parts} spare part (you have ${s.inventory.parts}).` : ' No parts.'} No crew needed.`),
        ),
        'Nothing is damaged.',
      );
    case 'heal':
      return targetGroup(
        s.crew.filter((c) => c.status !== 'dead' && c.hp < c.hpMax).map((c) =>
          queue({ ...base, crewId: c.id }, `Treat ${c.name} (HP ${c.hp}/${c.hpMax}${c.status === 'down' ? ', incapacitated' : ''})`, `Heals ${p.amount} HP, up to max.${c.status === 'down' ? ' Brings them back on their feet.' : ''}`),
        ),
        'Nobody is hurt.',
      );
    case 'clear_fire':
    case 'clear_breach': {
      const hz = m.effect.kind === 'clear_fire' ? 'fire' : 'breach';
      const rooms = hz === 'fire' ? s.ship.fires : s.ship.breaches;
      return targetGroup(
        rooms.map((x) => queue({ ...base, system: x }, `${hz === 'fire' ? 'Put out the fire' : 'Seal the breach'} in ${SYSTEM_NAMES[x]}`, 'No crew or parts needed. Does not repair integrity.')),
        hz === 'fire' ? 'No fires aboard.' : 'No breaches.',
      );
    }
    case 'divert_extended': {
      const sources: (PoweredSystem | 'reserve')[] = [...(freePower(s) > 0 ? ['reserve' as const] : []), ...POWERED.filter((x) => s.ship.systems[x].power > 0)];
      const nm = (x: PoweredSystem | 'reserve') => (x === 'reserve' ? 'Reactor reserve' : SYSTEM_NAMES[x]);
      return targetGroup(
        sources.map((from) => {
          const avail = from === 'reserve' ? freePower(s) : s.ship.systems[from].power;
          const dests: (PoweredSystem | 'reserve')[] = [...POWERED.filter((x) => x !== from && maxPowerFor(s, x) > s.ship.systems[x].power), ...(from !== 'reserve' ? ['reserve' as const] : [])];
          return group(`c-mod-${from}`, `From ${nm(from)} (${avail})`, dests.map((to) => {
            const room = to === 'reserve' ? 99 : maxPowerFor(s, to) - s.ship.systems[to].power;
            const amounts = Array.from({ length: p.amount }, (_, i) => i + 1).filter((n) => n <= avail && n <= room);
            return group(`c-mod-${from}-${to}`, `To ${nm(to)}`, amounts.map((n) =>
              queue({ ...base, from, to, amount: n }, `Move ${n} power`, `${nm(to)} will be at ${(to === 'reserve' ? freePower(s) : s.ship.systems[to].power) + n}.`),
            ));
          }));
        }),
        'No power to move.',
      );
    }
    default: {
      // No target: shield, decoy, plating, scanners, oxygen.
      const node = queue(base, label, info);
      return node;
    }
  }
}

/** Crew already given an order in the current plan. */
function busyCrew(s: GameState): Set<string> {
  const ids = new Set<string>();
  for (const o of s.combat?.queued ?? []) {
    if (o.kind === 'repair' || o.kind === 'control' || o.kind === 'item') ids.add(o.crewId);
    if (o.kind === 'treat') ids.add(o.byId);
  }
  return ids;
}

/**
 * Consumables as combat orders. The operator is chosen for the player: the first conscious
 * crew member with no order yet this round (shown on every key), so using an item takes no
 * extra scanning level. If nobody is free, the keys say so.
 */
function combatItemsMenu(s: GameState, queue: QueueFn): MenuNode | null {
  const items = usableConsumables(s, 'combat');
  if (!items.length) return null;
  const busy = busyCrew(s);
  const op = s.crew.find((c) => c.status === 'ok' && !busy.has(c.id)) ?? s.crew.find((c) => c.status === 'ok');
  const opId = op?.id ?? '';
  const by = op ? ` (by ${op.name})` : '';
  const nodes = items.map((c) => {
    const n = s.equipment.cargo[c.id];
    const base = { kind: 'item' as const, item: c.id, crewId: opId };
    const kind = targetKind(c);
    const label = `${c.name} (${n})`;
    const info = consumableSummary(c);
    if (kind === 'crew') {
      return group(`c-it-${c.id}`, label, s.crew.filter((x) => x.status !== 'dead' && x.hp < x.hpMax).map((x) =>
        queue({ ...base, targetId: x.id }, `${c.name} on ${x.name}${by}`, `HP ${x.hp}/${x.hpMax}${x.status === 'down' ? ', incapacitated' : ''}. ${info}`),
      ).concat(s.crew.some((x) => x.status !== 'dead' && x.hp < x.hpMax) ? [] : [action(`c-it-${c.id}-none`, 'Nobody is hurt', () => undefined, { enabled: false, disabledReason: 'Nobody is hurt.' })]), info);
    }
    if (kind) {
      const rooms = kind === 'room' ? SYSTEM_IDS.filter((x) => s.ship.systems[x].integrity < 3) : kind === 'fire' ? s.ship.fires : s.ship.breaches;
      return group(`c-it-${c.id}`, label, rooms.length
        ? rooms.map((x) => queue({ ...base, system: x }, `${c.name} on ${SYSTEM_NAMES[x]}${by}`, `${SYSTEM_NAMES[x]} integrity ${s.ship.systems[x].integrity}/3. ${info}`))
        : [action(`c-it-${c.id}-none`, 'Nothing to use it on', () => undefined, { enabled: false, disabledReason: kind === 'room' ? 'Nothing is damaged.' : kind === 'fire' ? 'No fires.' : 'No breaches.' })], info);
    }
    return queue(base, `${label}${by}`, info);
  });
  return group('c-items', `Use an item (${items.reduce((n, c) => n + s.equipment.cargo[c.id], 0)})`, nodes, `One item per round. Operator: ${op ? op.name : 'nobody is free'}.`);
}
