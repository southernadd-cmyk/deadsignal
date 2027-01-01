import { patrolVoices } from '../../content/battleVoices';
import {crewExchange} from '../../content/aapaExchanges';
/** Game screens: launch, bridge, navigation, ship, crew, journal, encounter, pause, debrief. */
import { type ConfirmSpec, type MenuNode, action, group } from '../../access/menu';
import { ENCOUNTERS, type Scene } from '../../content/encounters';
import { PERKS, TRAITS } from '../../content/crew';
import { SECTORS, nodeName } from '../../content/sectors';
import { CAMPAIGN, CAMPAIGN_CLUES, ENDING_VARIANTS, FINALE_ID } from '../../content/campaign';
import { RADIO_GLOSSARY } from '../../content/narrative';
import { TUTORIAL_OPENER, DEPARTURE, TALK_KINDS, TALK_TITLES } from '../../content/narrativeCrew';
import { canSay, openingLines, lineText, nextTalk } from '../../engine/narrative';
import { boxes, defeatLines, encounterLines, epilogue, finaleComment } from '../narrativeView';
import { allHazards, freePower, maxPowerFor, living, reactorCapacity, powerUsed, shieldCap, systemWorking } from '../../engine/core';
import { CADENCE_FATIGUE, cadenceWarning, edgeNote, isCadenceText, nodeScan } from '../../engine/threats';
import { choiceNeedsConfirm, choicePreview, choiceProblem, encounterDef, visibleChoices } from '../../engine/encounter';
import { dockRecruit, PRICES, purchaseCost, shopPrice, stockLeft, TOW } from '../../engine/game';
import { baseWeaponDamage, cargoUnits, dockStock, installedModule, installedWeapon, moduleSummary, upgradeSummary, upgradeSwapTarget, weaponSummary } from '../../engine/equipment';
import { installedUpgrades, reactorBonus, upgradeAmount, upgradeOf } from '../../engine/upgrades';
import { ITEMS, LIMITS, isEnabled, type ConsumableDef, type GearDef, type ItemDef, type ModuleDef, type UpgradeDef, type WeaponDef } from '../../content/equipment';
import { consumableSummary, targetKind, usableConsumables } from '../../engine/consumables';
import { GEAR_CONDITIONS, gearOf, gearSummary, gearSuppressed } from '../../engine/gear';
import { affordableFuel, cannotJump, fuelPlan, fuelStopNeeded } from '../../engine/fuelPlan';
import { previewJump, strandedState, jumpFuelCost, isDockHere, thrustersProblem } from '../../engine/travel';
import { type Difficulty, type GameState, type PerkId, type SkillId, type SystemId, POWERED, SKILLS, STATIONS, STATION_ROLE, SYSTEM_IDS, SYSTEM_NAMES } from '../../engine/types';
import { CREW_DEFS } from '../../content/crew';
import { CLUE_NAMES, SHORT_CLUES } from '../../engine/record';
import { SaveStore, type SlotKind } from '../../storage/save';
import type { App, ScreenFn, ScreenView } from '../app';
import { asset, esc, paras } from '../html';
import { Session } from '../session';
import { livePresentation, openingPresentation, combatReplayPresentation } from '../presentation3d';
import { crewCard, cutaway, goalLine, img, recentLog, routeMap, statusBar, systemsTable } from '../views';
import { combatScreen } from './combat';
import { hintFor } from './hints';
import { hooks, settingsScreen, titleScreen } from './system';
import { crewFates, openStory, relationships, storiesScreen, storyHistory, storyNotice, storyScreen } from './stories';
import {cinematicDescriptor} from '../../engine/cinematic';
import { aapaFollowupEntries } from '../../content/aapaFollowups';
import { aapaJournalAvailable,aapaJournalPages,type JournalSection } from '../../content/aapaJournal';
import { aapaTacticalBrief } from '../../content/aapaTactics';
import { aapaCrewBriefing } from '../../content/aapaCrew';
import { aapaDockContext,aapaTradeLog } from '../../content/aapaTrading';
import { aapaEngineeringSummary,aapaEngineeringReport } from '../../content/aapaEngineering';
import { aapaCourseStatus, aapaTravelLog } from '../../content/aapaNavigation';
import { aapaCaptainLog } from '../../content/aapaCaptainLog';
import { captainBrief } from '../../content/captainBrief';
import { aapaShipHistoryLines } from '../../content/aapaShipHistory';
import { aapaCharacterMemoryLines } from '../../content/aapaCharacterMemory';
import { aapaEarlierDecisionLines } from '../../content/aapaConsequences';
import { aapaMissionLines, aapaCombatAftermath, aapaEndingLines, aapaContractTransition } from '../../content/aapaDialogue';
import { AAPA_EPISODES, episodeScene } from '../../engine/episodeGraph';
import { memorialRecording, availableDirectorChoices, availableOptionalEpisodes, directorTravelChoice } from '../../engine/storyDirector';
import { narrativeSafeStop } from '../../engine/storyDispatch';
import { availableStories } from '../../engine/stories';

let store: SaveStore;
let session: Session | null = null;

export function getSession(): Session | null {
  return session;
}

type View = 'journal-archive' | 'tactical-briefing' | 'crew-briefing' | 'trade-log' | 'engineering-report' | 'navigation-log' | 'captain-log' | 'mission' | 'main' | 'nav' | 'ship' | 'crew' | 'journal' | 'pause' | 'stories' | 'story';

function view(app: App): View {
  return (app.ui.view as View) ?? 'main';
}

export function setView(app: App, v: View, focus?: string): void {
  app.ui.view = v;
  app.go(playScreen, { focus });
}

/** Run an engine action and re-render; returns success. */
export function act(app: App, a: Parameters<Session['dispatch']>[0]): boolean {
  if (!session) return false;
  const before = session.state.phase;
  const ok = session.dispatch(a);
  if (ok && session.state.phase !== before) app.ui.view = 'main';
  return ok;
}

// ------------------------------------------------------------------ registration

export function registerGame(app: App): void {
  store = new SaveStore(app.storage);
  hooks.continueRun = () => {
    if (!store.has('expedition')) return { enabled: false, reason: 'No saved expedition on this device.', run: () => undefined };
    return { enabled: true, label: 'Continue expedition', run: () => continueRun(app, 'expedition') };
  };
  hooks.expeditionSummary = () => {
    const saved = store.load('expedition');
    const state = saved.state;
    if (!state) return {
      status: saved.corrupt ? 'Save requires recovery' : 'No saved expedition',
      location: 'Wayfarer — awaiting launch',
      event: saved.corrupt ? 'Continue to recover your expedition.' : 'The relay network has fallen silent.',
    };
    const sector = SECTORS[state.sectorId];
    const node = sector.nodes[state.nodeId];
    return {
      status: state.phase === 'ended' ? 'Expedition concluded' : 'Expedition in progress',
      location: `${node.name} · ${sector.name} · ${state.stats.jumps} jump${state.stats.jumps === 1 ? '' : 's'}`,
      event: state.phase === 'combat' ? 'Hostile contact: '+ (state.combat?.enemy.name ?? 'Unknown') :
        state.phase === 'ended' ? 'Expedition report available' :
        state.phase === 'encounter' ? 'Encounter at '+node.name : sector.goal,
    };
  };
  hooks.tutorialSummary = () => {
    const saved = store.load('tutorial');
    if (!saved.state) return saved.corrupt ? 'Saved tutorial needs recovery.' : null;
    const state = saved.state;
    return `${SECTORS[state.sectorId].nodes[state.nodeId].name} · ${state.stats.jumps} jump${state.stats.jumps === 1 ? '' : 's'}`;
  };
  hooks.savedRun = () => store.load('expedition').state;
  hooks.newRun = () => app.go(launchScreen);
  hooks.tutorial = () => startTutorial(app);
}

function continueRun(app: App, slot: SlotKind): void {
  const res = store.load(slot);
  if (res.state) {
    session = new Session(res.state, slot, store, app, res.retry);
    app.records.note(res.state);
    app.ui.view = 'main';
    for(const k of Object.keys(app.ui))if(k.startsWith('mission:'))delete app.ui[k];
    app.announce(slot === 'tutorial' ? 'Tutorial loaded. Your expedition is unchanged.' : 'Expedition loaded.');
    app.ui.openingIndex = 0;
    app.go(!res.state.director && !res.state.tutorial && res.state.stats.jumps === 0 && res.state.visited.length <= 1 && !res.state.narrative.includes('opening') ? openingScreen : playScreen);
    return;
  }
  if (res.corrupt) app.go(recoveryScreen(slot, res.corrupt.error, res.corrupt.raw));
}

function startRun(app: App, slot: SlotKind, difficulty: Difficulty, tutorial: boolean, mode: 'campaign' | 'slice' | 'aapa' = 'slice'): void {
  const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  session = Session.start(app, store, slot, { seed, difficulty, tutorial, mode });
  app.ui.view = 'main';
  for(const k of Object.keys(app.ui))if(k.startsWith('mission:'))delete app.ui[k];
  app.ui.openingIndex = 0;
  if (tutorial) app.ui.practice = 0;
  app.go(tutorial ? controlsPracticeScreen : mode==='aapa' ? playScreen : openingScreen);
}

const openingScreen: ScreenFn = (app) => {
  const s = session!.state;
  const lines = openingLines(s);
  const i = Math.min((app.ui.openingIndex as number) ?? 0, lines.length - 1);
  const finish = () => {
    if (session!.dispatch({ type: 'OPENING_DONE' }, { quiet: true })) {
      delete app.ui.openingIndex;
      app.go(playScreen);
    }
  };
  return {
    id: 'opening',
    title: 'Opening transmission',
    backdrop: 'deep_space',
    presentation3d: openingPresentation(s, lineText(s, lines[i])),
    body: `<p class="opening-progress">Transmission ${i + 1} of ${lines.length}</p><p class="opening-narrative">${esc(lineText(s, lines[i]))}</p>`,
    intro: lineText(s, lines[i]),
    focus: 'opening-next',
    menu: [
      action('opening-next', 'Continue', () => {
        if (i + 1 >= lines.length) finish();
        else { app.ui.openingIndex = i + 1; app.go(openingScreen, { focus: 'opening-next' }); }
      }),
      action('opening-skip', 'Skip opening', finish),
    ],
  };
};

function startTutorial(app: App): void {
  if (store.has('tutorial')) {
    app.openModal({
      id: 'tut',
      title: 'Tutorial',
      body: '<p>You have a tutorial voyage in progress. Your expedition save is separate and is never touched by the tutorial.</p>',
      focus: 'tut-resume',
      menu: [
        action('tut-cancel', 'Cancel', () => undefined),
        action('tut-resume', 'Resume the tutorial', () => continueRun(app, 'tutorial')),
        action('tut-restart', 'Start the tutorial again', () => startRun(app, 'tutorial', 'story', true)),
      ],
    });
    return;
  }
  startRun(app, 'tutorial', 'story', true);
}

// ------------------------------------------------------------------ launch

const DIFFS: { id: Difficulty; label: string; text: string }[] = [
  { id:'relaxed', label:'Relaxed', text:'No permanent defeat from hull damage, crew loss or fuel shortage. Emergency recovery keeps the voyage going. Story choices still matter.' },
  { id: 'story', label: 'Story', text: '+4 fuel, +4 supplies, +4 scrap. Enemy attacks deal 1 less (minimum 1). Choices still matter.' },
  { id: 'standard', label: 'Standard', text: 'The intended balance: 8 fuel, 8 supplies, 6 scrap.' },
  { id: 'hard', label: 'Hard', text: '2 fewer supplies. Enemy attacks deal 1 more.' },
];

const MODES: { id: 'campaign' | 'slice' | 'aapa'; label: string; text: string }[] = [
  { id: 'aapa', label: 'The Names We Carry (preview)', text: 'An original Ad Astra Per Aspera narrative expedition. Investigate three isolated gateways across eight stops. Experimental campaign; existing modes remain available.' },
  { id: 'campaign', label: 'Full campaign', text: 'Three sectors: the Drift, the Shattered Relay and the Quiet Beyond, with a dock and a guardian in each. Roughly 45 to 75 minutes; save and leave at any time.' },
  { id: 'slice', label: 'Short expedition', text: 'One sector, the Drift: about 10 to 15 minutes.' },
];

export const launchScreen: ScreenFn = (app) => {
  const diff = (app.ui.difficulty as Difficulty) ?? 'standard';
  const preview = new URLSearchParams(window.location.search).get('aapaPreview') === '1';
  const modes = MODES.filter(x => preview || x.id !== 'aapa');
  const mode = modes.find(x=>x.id===app.ui.mode)?.id ?? 'campaign';
  const m = modes.find((x) => x.id === mode)!;
  const exists = store.has('expedition');
  const d = DIFFS.find((x) => x.id === diff)!;
  return {
    id: 'launch',
    title: 'New expedition',
    backdrop: 'deep_space',
    body: `
      ${img('ships/wayfarer.png', 'Wayfarer', 'ship-hero')}
      <dl class="kv">
        <dt>Ship</dt><dd>Wayfarer, salvage hauler (the only hull in this build). Hull 30, shields 4, oxygen 10, reactor 6.</dd>
        <dt>Crew</dt><dd>Mara Venn (pilot), Ivo Chen (engineer), Nia Okafor (gunner).</dd>
        <dt>Difficulty</dt><dd>${esc(d.label)} — ${esc(d.text)}</dd>
        <dt>Length</dt><dd>${esc(m.label)} — ${esc(m.text)}</dd>
        <dt>Goal</dt><dd>${esc(mode === 'aapa' ? SECTORS.aapa_corridor.goal : mode === 'campaign' ? 'Follow the surviving transmission across three sectors to its source, and decide what happens to the relay network.' : SECTORS.drift.goal)}</dd>
      </dl>
      <p class="note">Difficulty and input mode are independent. You can save and leave at any time from the Pause menu.${exists ? ' Starting will replace your current expedition save.' : ''}</p>`,
    focus: 'launch-start',
    menu: [
      action('launch-start', `Launch: ${m.label}, ${d.label}`, () => startRun(app, 'expedition', diff, false, mode), {
        description: 'Begin the expedition.',
        confirm: exists ? { title: 'Replace your saved expedition?', body: 'Your current expedition will be lost. Settings are kept.', confirmLabel: 'Replace and launch' } : undefined,
        danger: exists,
      }),
      group('launch-diff', `Difficulty: ${d.label}`, DIFFS.map((x) =>
        action(`launch-d-${x.id}`, `${x.label}${x.id === diff ? ' (selected)' : ''}`, () => {
          app.ui.difficulty = x.id;
          app.announce(`${x.label} selected.`);
          app.go(launchScreen, { focus: 'launch-start' });
        }, { description: x.text }),
      ), 'Relaxed, Story, Standard or Hard.'),
      group('launch-mode', `Length: ${m.label}`, modes.map((x) =>
        action(`launch-m-${x.id}`, `${x.label}${x.id === mode ? ' (selected)' : ''}`, () => {
          app.ui.mode = x.id;
          app.announce(`${x.label} selected.`);
          app.go(launchScreen, { focus: 'launch-start' });
        }, { description: x.text }),
      ), 'Full campaign or short expedition.'),
      action('launch-back', 'Back to title', () => app.go(titleScreen)),
    ],
  };
};

// ------------------------------------------------------------------ controls practice (tutorial step 0)

export const controlsPracticeScreen: ScreenFn = (app) => {
  const one = app.settings.inputMode === 'one';
  const tries = (app.ui.practice as number) ?? 0;
  return {
    id: 'practice',
    title: 'Tutorial: controls',
    intro: app.keyboardNavigation ? 'Use Tab or Shift+Tab to focus a practice button. Enter or Space activates it. Choose Ready when you want to go to the bridge.' : one ? 'Practise choosing a highlighted item. Wait for a choice to highlight, then press your switch. Choose Ready when you want to go to the bridge.' : 'Practise choosing a highlighted item. Press the Next switch to move the highlight and the Select switch to choose. Choose Ready when you want to go to the bridge.',
    backdrop: 'deep_space',
    hint: app.keyboardNavigation ? 'Tab to Ready, then press Enter or Space.' : one
      ? 'Wait until "Ready" is highlighted, then press your switch once.'
      : 'Press the Next switch until "Ready" is highlighted, then press the Select switch.',
    body: `
      ${boxes(session!.state, TUTORIAL_OPENER)}
      <p class="lede">Every decision in DEAD SIGNAL is one highlighted choice. Nothing is timed. Nothing happens until you choose.</p>
      <p>${app.keyboardNavigation ? "Use <strong>Tab and Shift+Tab</strong> to move focus and <strong>Enter or Space</strong> to choose." : one ? 'You are using <strong>one switch</strong>: choices light up one after another, and your switch picks the lit one.' : 'You are using <strong>two switches</strong>: Next moves the highlight, Select picks it.'}</p>
      <p>Practise below. Picking a practice item is harmless.${tries ? ` You have practised ${tries} time${tries > 1 ? 's' : ''}.` : ''}</p>`,
    menu: [
      action('prac-a', 'Practice: pick me', () => {
        app.ui.practice = tries + 1;
        app.announce('Nicely done. That is all there is to it.');
      }, { description: 'Harmless. Try it.' }),
      action('prac-b', 'Practice: or pick me', () => {
        app.ui.practice = tries + 1;
        app.announce('Good. Any time you change your mind, Back and Cancel are always there.');
      }),
      action('prac-ready', 'Ready — go to the bridge', () => setView(app, 'main'), { description: 'Continue the tutorial voyage. Its save is separate from your expedition.' }),
      action('prac-title', 'Return to title', () => app.go(titleScreen)),
    ],
  };
};

// ------------------------------------------------------------------ dispatcher

export const playScreen: ScreenFn = (app) => {
  if (!session) return titleScreen(app);
  const s = session.state;
  const v = view(app);
  if(v==='journal-archive'&&aapaJournalAvailable(s))return aapaJournalArchiveScreen(app);
  if(v==='journal'&&aapaJournalAvailable(s))return journalScreen(app);
  if (s.phase === 'ended') {
    const done = debriefScreen(app);
    return withHint(app, done);
  }
  if (v === 'pause') return pauseScreen(app);
  if(v==='tactical-briefing'&&aapaTacticalBrief(s).length)return tacticalBriefingScreen(app,s);
  if (s.phase === 'combat') return withHint(app, combatScreen(app, session, (a) => act(app, a)));
  if (v === 'ship') return withHint(app, shipScreen(app));
  if(v==='trade-log'&&s.director)return withHint(app,tradeLogScreen(app));
  if(v==='engineering-report'&&s.director)return withHint(app,engineeringReportScreen(app));
  if (v === 'crew') return withHint(app, crewScreen(app));
  if(v==='crew-briefing'&&s.director)return withHint(app,crewBriefingScreen(app));
  if (v === 'journal') return journalScreen(app);
  if (v === 'captain-log' && s.phase==='bridge') return withHint(app,captainLogScreen(app));
  if (v === 'navigation-log' && s.director && s.phase==='bridge') return withHint(app,navigationLogScreen(app));
  if (v === 'stories' && s.phase === 'bridge') return storiesScreen(app);
  if (v === 'story' && s.phase === 'bridge') return storyScreen(app);
  if (s.phase === 'encounter') return withHint(app, encounterScreen(app));
  if (v === 'nav') return withHint(app, navScreen(app));
  if(s.director && (v==='mission'||v==='main'&&!s.director.pendingTravel)) return withHint(app,missionScreen(app,s));
  return withHint(app, bridgeScreen(app));
};

/** The same active combat remains paused for free reading; no projections or
 * actions are run here and the last replay payload remains available on return. */
export function tacticalBriefingScreen(app:App,s:GameState):ScreenView{
 const lines=aapaTacticalBrief(s),key='mission:tactical-briefing';
 const i=Math.max(0,Math.min(Number(app.ui[key]??0),lines.length-1));
 const move=(n:number)=>{app.ui[key]=n;app.render();app.announce(lines[n]);};
 const menu:MenuNode[]=[];
 if(i<lines.length-1)menu.push(action('tactical-next','Next entry',()=>move(i+1)));
 if(i>0)menu.push(action('tactical-previous','Previous entry',()=>move(i-1)));
 menu.push(action('tactical-repeat','Repeat entry',()=>app.announce(lines[i])));
 menu.push(action('tactical-back','Back to tactical orders',()=>setView(app,'main')));
 return {id:'game-tactical-briefing',title:'Tactical briefing',...common(s),backdrop:'plain',
  body:'<p class="opening-progress">Entry '+(i+1)+' of '+lines.length+'</p><p class="opening-narrative">'+esc(lines[i])+'</p>',
  intro:lines[i],menu,menuTitle:'Tactical briefing',focus:menu[0]?.id};
}
function withHint(app: App, v: ScreenView): ScreenView {
  if (!session) return v;
  const show = session.state.tutorial || app.settings.hints;
  if (show) v.hint = hintFor(session.state, v.id);
  // A committed round may continue on a different engine screen (victory or retreat).
  // Display only the real resolved clip; no queued action or animation changes the reducer.
  const clip = session.combatReplay;
  if (clip && app.settings.graphicsEnabled) {
    try {
      v.presentation3d = combatReplayPresentation(clip);
      const stop = () => {
        session!.combatReplay = null;
        app.render();
      };
      // Combat already has six root actions. A seventh pushes Commit onto page 2,
      // breaking switch access. Reuse its existing Plan → Repeat report slot until
      // the animation is skipped; afterwards that original report action returns.
      if (v.id === 'game-combat') {
        const plan = v.menu.find(item => item.kind === 'group' && item.id === 'c-plan');
        const report = plan?.kind === 'group' ? plan.children.find(item => item.id === 'c-replay') : undefined;
        if (report?.kind === 'action') {
          report.label = 'Skip combat animation';
          report.description = 'Stop graphics only. The last round report remains on screen and can be repeated afterwards.';
          report.handler = stop;
        }
      } else {
        v.menu = [action('replay-skip', 'Skip combat animation', stop, {
          description: 'Immediately show the current game scene. No turn or reward changes.',
        }), ...v.menu];
      }
    } catch (err) {
      console.warn('Combat replay unavailable; game remains playable.', err);
      session.combatReplay = null;
    }
  }
  v.presentation3d ??= livePresentation(session.state, v, (a) => session!.problem(a));
  return v;
}

function common(s: GameState): Pick<ScreenView, 'status'> {
  return { status: statusBar(s) };
}

const backToBridge = (app: App) => action('back-main', 'Back', () => setView(app, 'main'));

// ------------------------------------------------------------------ bridge

const FUEL_AT_DOCK = 'Not enough fuel for any jump. Visit the dock again and buy fuel.';

/** The once-per-run tow, offered on the bridge and wherever a jump is refused for lack of fuel. */
function towAction(app: App, id: string): MenuNode {
  return action(id, 'Call the emergency tow', () => act(app, { type: 'TOW' }), {
    description: `Once per run: +${TOW.fuel} fuel, costs ${TOW.scrap} scrap (owed at the next dock if you are short).`,
    confirm: { title: 'Call the emergency tow?', body: `This can be done only once per run. You gain ${TOW.fuel} fuel and pay ${TOW.scrap} scrap (any shortfall becomes debt at the next dock).`, confirmLabel: 'Call the tow' },
  });
}

function revisitDock(app: App, id: string): MenuNode {
  const s = session!.state;
  return action(id, 'Visit the dock again', () => act(app, { type: 'REVISIT_DOCK' }), { description: `Trade and repair at ${SECTORS[s.sectorId].nodes[s.nodeId].name}.` });
}

function alerts(s: GameState): string[] {
  const out: string[] = [];
  const st = strandedState(s);
  if (st === 'tow') out.push(`Not enough fuel for any jump. Emergency tow available once: +${TOW.fuel} fuel for ${TOW.scrap} scrap.`);
  else if (fuelStopNeeded(s)) out.push(FUEL_AT_DOCK);
  if (s.ship.hull <= 10) out.push(`Hull critical: ${s.ship.hull}/${s.ship.hullMax}.`);
  if (s.ship.oxygen <= 3) out.push(`Oxygen low: ${s.ship.oxygen}/${s.ship.oxygenMax}.`);
  if (!systemWorking(s, 'life_support')) out.push('Life support is off: oxygen falls by 2 on each arrival.');
  if (s.ship.systems.bridge.integrity === 0) out.push('Bridge destroyed: you cannot jump until it is repaired.');
  for (const c of s.crew) if (c.status === 'down') out.push(`${c.name} is incapacitated: treat them (Crew) before ${2 - c.downJumps} more jump(s).`);
  for (const c of s.crew) if (c.pendingLevelUps) out.push(`${c.name} can level up (Crew).`);
  if (s.inventory.supplies < Math.ceil(s.crew.filter((c) => c.status !== 'dead').length / 3)) out.push('Out of supplies: the next jump will hurt the crew.');
  if (s.debt) out.push(`Tow debt: ${s.debt} scrap owed at the next dock.`);
  return out;
}

function bridgeScreen(app: App): ScreenView {
  const s = session!.state;
  const node = SECTORS[s.sectorId].nodes[s.nodeId];
  const al = alerts(s);
  const captain=aapaCaptainLog(s);
  const readyTalks = s.crew.filter(c => !session!.problem({ type: 'TALK', crewId: c.id }));
  const menu: MenuNode[] = [
    action('br-nav', 'Navigate', () => setView(app, 'nav'), { description: `Choose the next jump. ${node.edges.length} route${node.edges.length === 1 ? '' : 's'} from here.` }),
    action('br-ship', 'Ship', () => setView(app, 'ship'), { description: 'Power, repairs, systems.' }),
    action('br-crew', 'Crew', () => setView(app, 'crew'), { description: readyTalks.length ? `${readyTalks.length} crew conversation${readyTalks.length === 1 ? '' : 's'} ready. Stations, treatment and rest.` : 'Stations, treatment, rest, level-ups.' }),
    action('br-journal', 'Journal', () => setView(app, 'journal'), { description: 'Objective, clues, factions, full log.' }),
  ];
  if(s.director){
    menu.unshift(action('br-mission','Mission computer',()=>setView(app,'mission')),action('br-captain-log','Captain’s log',()=>openCaptainLog(app)));
  }
  const refuel = fuelStopNeeded(s);
  if (isDockHere(s)) menu.splice(refuel ? 0 : 4, 0, revisitDock(app, 'br-dock'));
  const story = s.director?null:storyNotice(s);
  if (story) menu.splice(isDockHere(s) ? 5 : 4, 0, action('br-story', story.label, () => openStory(app, story.id), { description: story.text }));
  const nextSector = s.campaign ? CAMPAIGN[s.sectorId].next : null;
  const cadence = nextSector && s.nodeId === CAMPAIGN[s.sectorId].exit ? cadenceWarning(s) : null;
  if (nextSector && s.nodeId === CAMPAIGN[s.sectorId].exit) {
    const p = session!.problem({ type: 'NEXT_SECTOR' });
    const to = SECTORS[nextSector];
    menu.unshift(action('br-next', `Continue to ${to.name}`, () => act(app, { type: 'NEXT_SECTOR' }), {
      enabled: !p,
      disabledReason: p ?? undefined,
      description: cadence ? `The Cadence: everyone gains ${CADENCE_FATIGUE} fatigue on arrival. No fuel or supplies: this is not a jump.` : `Cross into ${to.name}. No fuel or supplies: this is not a jump. ${to.goal}`,
    }));
  }
  // Out of fuel, the way forward is always the first choice.
  if (strandedState(s) === 'tow') menu.unshift(towAction(app, 'br-tow'));
  const items = usableConsumables(s, 'bridge');
  if (items.length) menu.push(bridgeItemsMenu(app, items));
  menu.push(action('br-pause', 'Pause menu', () => setView(app, 'pause'), { description: 'Settings, save and quit.' }));
  return {
    id: 'game-bridge',
    title: 'Bridge',
    menuTitle: "Captain's orders",
    ...common(s),
    backdrop: 'deep_space',
    body: `<div class="bridge-view">
      <section class="mfd bridge-objective" aria-label="Objective and location">${goalLine(s)}</section>
      <p class="bridge-condition"><strong>Hull:</strong> ${s.ship.hull}/${s.ship.hullMax} · <strong>Oxygen:</strong> ${s.ship.oxygen}/${s.ship.oxygenMax} · <strong>Fuel:</strong> ${s.inventory.fuel} · <strong>Supplies:</strong> ${s.inventory.supplies}</p>
      <section class="bridge-story" aria-label="Latest story development"><h2>Latest transmission</h2><p>${esc(s.log.at(-1)?.text ?? nodeScan(s, node))}</p></section>
      ${cadence ? `<p class="bridge-alert-summary">${esc(cadence)}</p>` : ''}
      ${al.length ? `<p class="bridge-alert-summary">${cannotJump(s) ? esc(al[0]) : `${al.length} active alert${al.length === 1 ? '' : 's'} — see ship status.`}</p>` : ''}
      ${s.narrative.includes('departure') && s.visited.length <= 1 ? boxes(s, DEPARTURE) : ''}
      ${al.length ? `<div class="alerts" role="group" aria-label="Alerts"><h2 class="h-small">Alerts</h2><ul>${al.map((a) => `<li>⚠ ${esc(a)}</li>`).join('')}</ul></div>` : ''}
      <div class="viewport">${cutaway(s)}
        <p class="viewport-foot" aria-hidden="true"><span>Reactor ${powerUsed(s)}/${reactorCapacity(s)}</span><span>Crew ${s.crew.filter((c) => c.status === 'ok').length}/${s.crew.filter((c) => c.status !== 'dead').length}</span><span>${allHazards(s).length ? `${allHazards(s).length} hazard${allHazards(s).length > 1 ? 's' : ''}` : 'No hazards'}</span></p></div>
      <p class="scan"><span class="tag">Sensors</span> ${esc(nodeScan(s, node))}</p>
      ${recentLog(s, 5)}
      </div>`,
    menu,
    intro: cadence ?? captain[0],
    focus: strandedState(s) === 'tow' ? 'br-tow' : refuel ? 'br-dock' : 'br-nav',
  };
}

// ------------------------------------------------------------------ captain's log (AAPA)

function openCaptainLog(app:App,from:'main'|'journal'='main'):void{
 app.ui['mission:captain-log-return']=from;
 delete app.ui['mission:captain-log'];
 setView(app,'captain-log');
}

/** A separate, freely readable page keeps the main transmission and its scan
 * choices unchanged. Returning to the mission does not consume its reading position. */
function captainLogScreen(app:App):ScreenView{
 const s=session!.state,lines=s.director?aapaCaptainLog(s):captainBrief(s),key='mission:captain-log';
 const i=Math.max(0,Math.min(Number(app.ui[key]??0),lines.length-1));
 const move=(n:number)=>{app.ui[key]=n;app.render();app.announce(lines[n]);};
 const menu:MenuNode[]=[];
 if(i<lines.length-1)menu.push(action('captain-next','Next log entry',()=>move(i+1)));
 if(i>0)menu.push(action('captain-previous','Previous log entry',()=>move(i-1)));
 menu.push(action('captain-repeat','Repeat log entry',()=>app.announce(lines[i])));
 if(s.director){
  menu.push(action('captain-route','Travel history',()=>openNavigationLog(app,'captain-log')));
  menu.push(action('captain-trade','Trade history',()=>openTradeLog(app,'captain-log')));
 }
 const from=app.ui['mission:captain-log-return']==='journal'?'journal':'main';
 menu.push(action('captain-back',from==='journal'?'Back to journal':'Back to mission',()=>setView(app,from,from==='journal'?'journal-captain-log':undefined)));
 return {id:'game-captain-log',title:'Captain’s log',...common(s),backdrop:'plain',
  body:'<p class="opening-progress">Entry '+(i+1)+' of '+lines.length+'</p><p class="opening-narrative">'+esc(lines[i])+'</p>',
  intro:lines[i],menu,menuTitle:'Captain’s log',focus:menu[0]?.id};
}

// ------------------------------------------------------------------ trade ledger
function openTradeLog(app:App,from:'main'|'captain-log'):void{
 app.ui['mission:trade-return']=from;
 delete app.ui['mission:trade-log'];
 setView(app,'trade-log');
}
function tradeLogScreen(app:App):ScreenView{
 const s=session!.state,lines=aapaTradeLog(s),key='mission:trade-log';
 const i=Math.max(0,Math.min(Number(app.ui[key]??0),lines.length-1));
 const move=(n:number)=>{app.ui[key]=n;app.render();app.announce(lines[n]);};
 const menu:MenuNode[]=[];
 if(i<lines.length-1)menu.push(action('trade-next','Next entry',()=>move(i+1)));
 if(i>0)menu.push(action('trade-previous','Previous entry',()=>move(i-1)));
 menu.push(action('trade-repeat','Repeat entry',()=>app.announce(lines[i])));
 const from=app.ui['mission:trade-return']==='captain-log'?'captain-log':'main';
 menu.push(action('trade-back',from==='captain-log'?'Back to captain’s log':'Back to dock',()=>setView(app,from)));
 return {id:'game-trade-log',title:'Trade history',...common(s),backdrop:'plain',
  body:'<p class="opening-progress">Entry '+(i+1)+' of '+lines.length+'</p><p class="opening-narrative">'+esc(lines[i])+'</p>',
  intro:lines[i],menu,menuTitle:'Trade history',focus:menu[0]?.id};
}

// ------------------------------------------------------------------ navigation

function hazardText(h: string): string {
  return h === 'low' ? 'low danger' : h === 'medium' ? 'medium danger' : 'high danger';
}

function navScreen(app: App): ScreenView {
  const s = session!.state;
  const sec = SECTORS[s.sectorId];
  const node = sec.nodes[s.nodeId];
  const routes = node.edges.map((e) => {
    const t = sec.nodes[e.to];
    const p = previewJump(s, e);
    const next = t.edges.map((n) => sec.nodes[n.to].name);
    const problem = session!.problem({ type: 'JUMP', to: e.to });
    return { e, t, p, next, problem };
  });
  const course=aapaCourseStatus(s);
  const rescue: MenuNode[] = strandedState(s) === 'tow' ? [towAction(app, 'nav-tow')] : fuelStopNeeded(s) ? [revisitDock(app, 'nav-dock')] : [];
  const rows = routes
    .map(({ e, t, p, next }) => `<tr><th scope="row">${esc(t.name)}</th><td>${p.fuel} fuel${p.fuel !== e.fuel ? ` (Navigator −1)` : ''}, ${p.supplies} supplies</td><td>${hazardText(e.hazard)}</td><td>${e.reward === 'none' ? 'no salvage expected' : `${e.reward} reward`}</td><td>${esc(edgeNote(s, e))}</td><td>${next.length ? esc(next.join(', ')) : 'Final destination'}</td></tr>`)
    .join('');
  return {
    id: 'game-nav',
    title: 'Navigation',
    menuTitle: 'Plot a course',
    ...common(s),
    backdrop: 'deep_space',
    body: `
      ${goalLine(s)}
      ${course?'<p class="navigation-story">'+esc(course)+'</p>':''}
      <p class="navigation-stock">Fuel: <strong>${s.inventory.fuel}</strong> · Supplies: <strong>${s.inventory.supplies}</strong></p>
      ${rescue.length ? `<p class="navigation-warning">${esc(alerts(s)[0])}</p>` : ''}
      <p class="navigation-legend">Gold: current position and available routes · Violet: visited stops</p>
      ${routeMap(s)}
      ${routes.length ? `<table class="sys-table"><caption>Routes from ${esc(node.name)}. You have ${s.inventory.fuel} fuel and ${s.inventory.supplies} supplies. Each jump uses 1 supply per 3 living crew (rounded up). What waits at each place is unknown until you arrive.</caption>
      <thead><tr><th scope="col">Destination</th><th scope="col">Cost</th><th scope="col">Danger</th><th scope="col">Estimated reward</th><th scope="col">Sensor note</th><th scope="col">Next hop</th></tr></thead><tbody>${rows}</tbody></table>` : '<p>No routes onward from here.</p>'}`,
    intro: course,
    focus: rescue[0]?.id ?? (routes[0] ? `nav-${routes[0].e.to}` : 'back-main'),
    menu: [
      ...rescue,
      ...routes.map(({ e, t, p, problem }) =>
        action(`nav-${e.to}`, `Jump to ${t.name}`, () => {
          app.play('select');
          act(app, { type: 'JUMP', to: e.to });
        }, {
          enabled: !problem,
          disabledReason: problem ?? undefined,
          description: `${p.fuel} fuel, ${p.supplies} supplies, ${hazardText(e.hazard)}. ${edgeNote(s, e)} ${nodeScan(s, t)}`,
          confirm: {
            title: `Jump to ${t.name}?`,
            body: `Costs ${p.fuel} fuel (${s.inventory.fuel} → ${s.inventory.fuel - p.fuel}) and ${p.supplies} supplies (${s.inventory.supplies} → ${s.inventory.supplies - p.supplies}). Oxygen ${s.ship.oxygen} → ${p.oxygenAfter} on arrival. ${hazardText(e.hazard)}. ${p.warnings.join(' ')}${p.effects.length ? ` During the jump: ${p.effects.join(' ')}` : ''}`,
            confirmLabel: 'Jump',
          },
        }),
      ),
      ...routes.filter(({ e }) => !thrustersProblem(s, e)).map(({ e, t }) => {
        const p = previewJump(s, e, true);
        const problem = session!.problem({ type: 'JUMP', to: e.to, thrusters: true });
        const th = upgradeOf(s, 'travel_discount')!;
        return action(`nav-${e.to}-thrust`, `Jump to ${t.name} with ${th.name} (${p.fuel} fuel)`, () => {
          app.play('select');
          act(app, { type: 'JUMP', to: e.to, thrusters: true });
        }, {
          enabled: !problem,
          disabledReason: problem ?? undefined,
          description: `Spends the once-per-sector discount: ${p.fuel} fuel instead of ${e.fuel}.`,
          confirm: {
            title: `Jump to ${t.name} with ${th.name}?`,
            body: `Uses the discount for this sector. Costs ${p.fuel} fuel (${s.inventory.fuel} → ${s.inventory.fuel - p.fuel}) and ${p.supplies} supplies (${s.inventory.supplies} → ${s.inventory.supplies - p.supplies}). Oxygen ${s.ship.oxygen} → ${p.oxygenAfter} on arrival. ${hazardText(e.hazard)}. ${p.warnings.join(' ')}${p.effects.length ? ` During the jump: ${p.effects.join(' ')}` : ''}`,
            confirmLabel: 'Jump',
          },
        });
      }),
      ...(course?[action('nav-history','Travel history',()=>openNavigationLog(app,'nav'))]:[]),
      backToBridge(app),
    ],
  };
}

function openNavigationLog(app:App,back:'nav'|'captain-log'):void{
 delete app.ui['mission:navigation-log'];
 app.ui['mission:navigation-back']=back;
 setView(app,'navigation-log');
}

/** Free route reading, independent of actual navigation or jump confirmation. */
function navigationLogScreen(app:App):ScreenView{
 const s=session!.state,lines=aapaTravelLog(s),key='mission:navigation-log';
 const i=Math.max(0,Math.min(Number(app.ui[key]??0),lines.length-1));
 const move=(n:number)=>{app.ui[key]=n;app.render();app.announce(lines[n]);};
 const back=app.ui['mission:navigation-back']==='captain-log'?'captain-log':'nav';
 const menu:MenuNode[]=[];
 if(i<lines.length-1)menu.push(action('travel-log-next','Next entry',()=>move(i+1)));
 if(i>0)menu.push(action('travel-log-previous','Previous entry',()=>move(i-1)));
 menu.push(action('travel-log-repeat','Repeat entry',()=>app.announce(lines[i])));
 menu.push(action('travel-log-back',back==='nav'?'Back to navigation':'Back to captain’s log',()=>setView(app,back)));
 return {id:'game-navigation-log',title:'Travel history',...common(s),backdrop:'plain',
  body:'<p class="opening-progress">Entry '+(i+1)+' of '+lines.length+'</p><p class="opening-narrative">'+esc(lines[i])+'</p>',
  intro:lines[i],menu,menuTitle:'Travel history',focus:menu[0]?.id};
}

// ------------------------------------------------------------------ ship

function shipScreen(app: App): ScreenView {
  const s = session!.state;
  const power: MenuNode[] = POWERED.map((id) => {
    const sys = s.ship.systems[id];
    const max = maxPowerFor(s, id);
    const opts = Array.from({ length: (sys.integrity > 0 ? max : 0) + 1 }, (_, n) => n).filter((n) => n !== sys.power);
    return group(`pw-${id}`, `${SYSTEM_NAMES[id]}: power ${sys.power}/${max}`, opts.map((n) => {
      const problem = session!.problem({ type: 'SET_POWER', system: id, power: n });
      return action(`pw-${id}-${n}`, `Set ${SYSTEM_NAMES[id]} to ${n}`, () => act(app, { type: 'SET_POWER', system: id, power: n }), {
        enabled: !problem,
        disabledReason: problem ?? undefined,
        description: powerEffect(s, id, n),
      });
    }), sys.integrity <= 0 ? 'Destroyed: repair it first.' : powerEffect(s, id, sys.power));
  });
  const damaged = SYSTEM_IDS.filter((id) => s.ship.systems[id].integrity < 3);
  const repairs: MenuNode[] = damaged.map((id) => {
    const problem = session!.problem({ type: 'REPAIR', system: id });
    return action(`rp-${id}`, `Repair ${SYSTEM_NAMES[id]} (${s.ship.systems[id].integrity}/3)`, () => act(app, { type: 'REPAIR', system: id }), {
      enabled: !problem,
      disabledReason: problem ?? undefined,
      description: s.inventory.parts > 0
        ? 'Costs 1 spare part. Restores 1 integrity, or 2 with a conscious engineer (engineering 2+).'
        : 'No spare parts: a field patch restores 1 integrity, once per stop.',
    });
  });
  const hazards = allHazards(s);
  const hazardItems: MenuNode[] = hazards.map((h) => {
    const problem = session!.problem({ type: 'CONTROL_HAZARD', system: h.system, hazard: h.hazard });
    return action(`hz-${h.hazard}-${h.system}`, `${h.hazard === 'fire' ? 'Put out the fire' : 'Seal the breach'} in ${SYSTEM_NAMES[h.system]}`, () => act(app, { type: 'CONTROL_HAZARD', system: h.system, hazard: h.hazard }), {
      enabled: !problem,
      disabledReason: problem ?? undefined,
      description: 'Free outside combat. Uses no parts.',
    });
  });
  const inEnc = s.phase === 'encounter';
  const summary=aapaEngineeringSummary(s);
  return {
    id: 'game-ship',
    title: 'Ship: Wayfarer',
    menuTitle: 'Engineering orders',
    intro:summary,
    ...common(s),
    backdrop: 'deep_space',
    body: `
      <p class="station-brief"><strong>Reactor:</strong> ${powerUsed(s)}/${reactorCapacity(s)} power used, ${freePower(s)} free. <strong>Spare parts:</strong> ${s.inventory.parts}. ${hazards.length ? `<strong>Hazards:</strong> ${hazards.length}.` : "No active fires or breaches."}</p>
      <p class="station-guide">Power comes from the reactor (capacity ${reactorCapacity(s)}: 6 when intact, 4/2/0 when damaged${reactorBonus(s) || upgradeOf(s, 'reactor_cap') ? `, +1 from ${upgradeOf(s, 'reactor_cap')!.name} only at full integrity` : ''}). Systems only work with power. Changing power outside combat is free. Repairs restore system integrity; hull is repaired at docks.</p>
      <section class="engineering-cutaway">${cutaway(s)}</section><p class="engineering-selection">Select a power, repair or hazard order to inspect its system.</p>
      <section class="engineering-dossier">${systemsTable(s)}
      <p>Spare parts: ${s.inventory.parts}. Free reactor power: ${freePower(s)}.</p>
      ${loadoutPanel(s)}</section>`,
    menu: [
      ...(hazards.length ? [group('ship-hazard', `Fires and breaches (${hazards.length})`, hazardItems, 'Deal with them before jumping.')] : []),
      group('ship-power', `Power (${powerUsed(s)}/${reactorCapacity(s)} used)`, power, 'Move reactor power between systems.'),
      group('ship-repair', `Repair (${s.inventory.parts} parts${s.inventory.parts ? '' : ', field patch'})`, repairs.length ? repairs : [action('rp-none', 'Nothing is damaged', () => undefined, { enabled: false, disabledReason: 'All systems are intact.' })], 'Spend spare parts to restore integrity.'),
      ...(summary?[action('ship-report','Engineering report',()=>{delete app.ui['mission:engineering-report'];setView(app,'engineering-report');})]:[]),
      action('back-main', inEnc ? 'Back to the encounter' : 'Back to bridge', () => setView(app, 'main')),
    ],
  };
}

/** Free paginated report; reading never performs a repair or consumes a part. */
function engineeringReportScreen(app:App):ScreenView{
 const s=session!.state,lines=aapaEngineeringReport(s),key='mission:engineering-report';
 const i=Math.max(0,Math.min(Number(app.ui[key]??0),lines.length-1));
 const move=(n:number)=>{app.ui[key]=n;app.render();app.announce(lines[n]);};
 const menu:MenuNode[]=[];
 if(i<lines.length-1)menu.push(action('engineering-next','Next entry',()=>move(i+1)));
 if(i>0)menu.push(action('engineering-previous','Previous entry',()=>move(i-1)));
 menu.push(action('engineering-repeat','Repeat entry',()=>app.announce(lines[i])));
 menu.push(action('engineering-back','Back to engineering',()=>setView(app,'ship')));
 return {id:'game-engineering-report',title:'Engineering report',...common(s),backdrop:'plain',
  body:'<p class="opening-progress">Entry '+(i+1)+' of '+lines.length+'</p><p class="opening-narrative">'+esc(lines[i])+'</p>',
  intro:lines[i],menu,menuTitle:'Engineering report',focus:menu[0]?.id};
}

export function powerEffect(s: GameState, id: string, n: number): string {
  switch (id) {
    case 'weapons': {
      const w = installedWeapon(s);
      const d = baseWeaponDamage(w, n);
      return n === 0 ? `${w.name} offline.` : d > 0 ? `${w.name} fires for ${d}.` : `${w.name} needs power ${w.effect.params.power} to fire.`;
    }
    case 'shields':
    {
      const extra = n >= (upgradeOf(s, 'shield_regen')?.effect.params.power ?? 99) ? upgradeAmount(s, 'shield_regen') : 0;
      return n === 0 ? 'Shields do not regenerate.' : `Shields regenerate ${n + extra} per combat round${extra ? ` (including ${upgradeOf(s, 'shield_regen')!.name})` : ''} (max ${shieldCap(s)}).`;
    }
    case 'engines':
      return n === 0 ? 'No evasion or retreat.' : n === 1 ? 'Retreat possible; evasion −2 damage.' : 'Retreat possible; evasion −3 damage.';
    case 'life_support':
      return n === 0 ? 'Oxygen falls (−2 per stop, −2 per combat round). Fires and breaches cost more.' : 'Oxygen recovers (+2 per stop, +1 per combat round), minus any fire or breach losses.';
    case 'medbay':
      return n === 0 ? 'Treatment costs 1 supplies; no combat healing.' : 'Free treatment once per crew per stop; combat healing possible.';
  }
  return '';
}

// ------------------------------------------------------------------ crew

function crewScreen(app: App): ScreenView {
  const s = session!.state;
  const members = s.crew.filter((c) => c.status !== 'dead');
  const open = members.find(c => app.openGroups[0] === `cr-${c.id}`)?.id ?? null;
  if (open) app.ui.crewSel = open;
  const sel = open ?? (app.ui.crewSel as string) ?? members[0]?.id;
  const cur = members.find((c) => c.id === sel) ?? members[0];
  const menu: MenuNode[] = members.map((c) => {
    const assign = STATIONS.map((st) => {
      const p = session!.problem({ type: 'ASSIGN', crewId: c.id, station: st });
      const occ = s.crew.find((x) => x.station === st && x.id !== c.id);
      return action(`as-${c.id}-${st}`, `${SYSTEM_NAMES[st]} (${STATION_ROLE[st]})`, () => act(app, { type: 'ASSIGN', crewId: c.id, station: st }), {
        enabled: !p,
        disabledReason: p ?? undefined,
        description: occ ? `Swaps with ${occ.name}.` : 'Station is empty.',
      });
    });
    const pStandby = session!.problem({ type: 'ASSIGN', crewId: c.id, station: null });
    assign.push(action(`as-${c.id}-none`, 'Standby (no station)', () => act(app, { type: 'ASSIGN', crewId: c.id, station: null }), { enabled: !pStandby, disabledReason: pStandby ?? undefined }));
    const treatP = session!.problem({ type: 'TREAT', crewId: c.id });
    const restP = session!.problem({ type: 'REST', crewId: c.id });
    const items: MenuNode[] = [
      action(`cr-view-${c.id}`, `Show ${c.name.split(' ')[0]}'s details`, () => {
        app.ui.crewSel = c.id;
        app.announce(`${c.name}. HP ${c.hp} of ${c.hpMax}. Morale ${c.morale}. Fatigue ${c.fatigue}. ${c.station ? 'Station ' + SYSTEM_NAMES[c.station] : 'Standby'}. ${gearLine(s, c)}`);
      }),
      group(`cr-assign-${c.id}`, `Assign station (now ${c.station ? SYSTEM_NAMES[c.station] : 'standby'})`, assign, 'One crew member per station.'),
      action(`cr-treat-${c.id}`, `Treat (HP ${c.hp}/${c.hpMax})`, () => act(app, { type: 'TREAT', crewId: c.id }), {
        enabled: !treatP,
        disabledReason: treatP ?? undefined,
        description: systemWorking(s, 'medbay') ? 'Medbay is powered: free once per crew member per stop, then 1 supplies. Restores 3 HP (+1 with a medic).' : 'Medbay unpowered: costs 1 supplies. Restores 3 HP (+1 with a medic).',
      }),
      action(`cr-rest-${c.id}`, `Rest (fatigue ${c.fatigue}/5)`, () => act(app, { type: 'REST', crewId: c.id }), {
        enabled: !restP,
        disabledReason: restP ?? undefined,
        description: isDockHere(s) ? 'Free at the dock: fatigue to 0.' : 'Costs 1 supplies: fatigue −2.',
      }),
    ];
    const talk = nextTalk(s, c.id);
    const talkP = session!.problem({ type: 'TALK', crewId: c.id });
    if (talk) items.push(action(`cr-talk-${c.id}`, `Talk to ${c.name}`, () => {
      if (session!.dispatch({ type: 'TALK', crewId: c.id })) {
        app.go(() => ({
          id: 'crew-talk', title: c.name, backdrop: 'deep_space',
          body: `<section class="encounter-view"><h2 class="h-small">${esc(TALK_TITLES[TALK_KINDS[talk.index]])}</h2>${boxes(session!.state, talk.lines)}</section>`,
          intro: talk.lines.filter(line => canSay(session!.state, line)).map(line => lineText(session!.state, line)).join(' '),
          menu: [action('talk-continue', 'Continue', () => setView(app, 'crew'))],
        }));
      }
    }, { enabled: !talkP, disabledReason: talkP ?? undefined, description: TALK_TITLES[TALK_KINDS[talk.index]] }));
    if (c.pendingLevelUps) items.push(levelUpGroup(app, c.id));
    return group(`cr-${c.id}`, `${c.name} — ${c.status === 'down' ? 'INCAPACITATED' : `HP ${c.hp}/${c.hpMax}`}${c.pendingLevelUps ? ', level-up ready' : ''}`, items, `${c.role}. ${c.station ? SYSTEM_NAMES[c.station] : 'Standby'}. ${gearLine(s, c)}${talk && !talkP ? ' Conversation ready.' : ''}`);
  });
  if(s.director)menu.push(action('cr-briefing','Mission check-ins',()=>{delete app.ui['mission:crew-briefing'];setView(app,'crew-briefing');},{description:'Current crew condition and available crew reactions. Free to read or repeat.'}));
  if (s.phase === 'bridge') {
    const n = availableStories(s).length;
    menu.push(action('cr-stories', `Stories${n ? ` (${n} ready)` : ''}`, () => setView(app, 'stories'), { description: 'Side stories, their history, and trust between crew.' }));
  }
  menu.push(action('back-main', s.phase === 'encounter' ? 'Back to the encounter' : 'Back to bridge', () => setView(app, 'main')));
  const rel = cur ? relationships(s, cur.id) : '';
  return {
    id: 'game-crew',
    title: 'Crew',
    menuTitle: 'Speak to a crew member',
    ...common(s),
    backdrop: 'deep_space',
    body: `
      <p class="station-brief"><strong>Crew:</strong> ${s.crew.filter(c => c.status === "ok").length} conscious, ${s.crew.filter(c => c.status === "down").length} incapacitated, ${s.crew.filter(c => c.status === "dead").length} dead.</p>
      <p class="station-guide">Each station gives its crew member's skill bonus to that system: Bridge (pilot: evasion), Weapons (gunner: +1 weapon damage at gunnery 2), Engines, Shields, Medbay (medic). Fatigue 4+ turns skill bonuses off. Incapacitated crew must be treated within 3 combat rounds or 2 jumps.</p>
      ${cur ? `<section class="crew-feature">${crewCard(cur, true)}</section>` : '<p>No surviving crew members.</p>'}
      <section class="crew-dossier">${rel ? `<h2 class="h-small">${esc(cur!.name.split(' ')[0])}'s trust</h2>${rel}` : ''}
      <h2 class="h-small">Whole crew</h2>
      ${s.crew.map((c) => crewCard(c)).join('')}</section>`,
    menu,
  };
}

/** Free, paginated crew check-in. Never dispatches a personal talk or changes morale. */
function crewBriefingScreen(app:App):ScreenView{
 const s=session!.state,entries=aapaCrewBriefing(s),key='mission:crew-briefing';
 const i=Math.max(0,Math.min(Number(app.ui[key]??0),entries.length-1));
 const move=(n:number)=>{app.ui[key]=n;app.render();app.announce(entries[n].text);};
 const menu:MenuNode[]=[];
 if(i<entries.length-1)menu.push(action('brief-next','Next entry',()=>move(i+1)));
 if(i>0)menu.push(action('brief-previous','Previous entry',()=>move(i-1)));
 menu.push(action('brief-repeat','Repeat entry',()=>app.announce(entries[i].text)));
 menu.push(action('brief-back','Back to crew',()=>setView(app,'crew')));
 return {id:'game-crew-briefing',title:'Crew mission check-ins',...common(s),backdrop:'plain',
  body:'<p class="opening-progress">Entry '+(i+1)+' of '+entries.length+'</p><p class="opening-narrative">'+esc(entries[i].text)+'</p>',
  intro:entries[i].text,menu,menuTitle:'Crew mission check-ins',focus:menu[0]?.id};
}
function levelUpGroup(app: App, crewId: string): MenuNode {
  const c = session!.state.crew.find((x) => x.id === crewId)!;
  const skills = SKILLS.filter((k) => c.skills[k] < 5).map((k: SkillId) =>
    action(`lv-${crewId}-${k}`, `+1 ${k} (now ${c.skills[k]})`, () => act(app, { type: 'LEVEL_UP', crewId, pick: { skill: k } })),
  );
  const perks = (Object.keys(PERKS) as PerkId[]).filter((p) => !c.perks.includes(p)).map((p) =>
    action(`lv-${crewId}-${p}`, PERKS[p].name, () => act(app, { type: 'LEVEL_UP', crewId, pick: { perk: p } }), { description: PERKS[p].text }),
  );
  return group(`cr-lv-${crewId}`, 'Level up (choose one)', [group(`lv-sk-${crewId}`, 'Improve a skill', skills), group(`lv-pk-${crewId}`, 'Learn a perk', perks)], 'You can also leave this for later.');
}

// ------------------------------------------------------------------ journal

/** Separate finite pages keep long archival records within the switch reader.
 * Returning to the journal or mission never changes the saved expedition. */
function aapaJournalArchiveScreen(app:App):ScreenView{
 const s=session!.state,requested=app.ui['mission:journal-section'];
 const section:JournalSection=requested==='evidence'||requested==='ship-log'||requested==='relationships'||requested==='followups'?requested:'timeline';
 const titles:Record<JournalSection,string>={timeline:'Expedition timeline',evidence:'Evidence and case status','ship-log':'Ship log',relationships:'Faction relationships',followups:'Expedition follow-ups'};
 const lines=aapaJournalPages(s,section),key='mission:journal-index';
 const i=Math.max(0,Math.min(Number(app.ui[key]??0),lines.length-1));
 const move=(n:number)=>{app.ui[key]=n;app.render();app.announce(lines[n]);};
 const menu:MenuNode[]=[];
 const followup=section==='followups'&&i>0?aapaFollowupEntries(s)[i-1]:undefined;
 if(followup?.canAcknowledge)menu.push(action('followup-ack','Acknowledge follow-up',()=>{
  if(act(app,{type:'DIRECTOR_FOLLOWUP',sourceSequence:followup.sourceSequence})){
   app.render();app.announce(aapaJournalPages(session!.state,'followups')[i]);
  }
 }));
 if(i<lines.length-1)menu.push(action('journal-next','Next entry',()=>move(i+1)));
 if(i>0)menu.push(action('journal-previous','Previous entry',()=>move(i-1)));
 menu.push(action('journal-repeat','Repeat entry',()=>app.announce(lines[i])));
 menu.push(action('journal-back','Back to journal',()=>setView(app,'journal')));
 return {id:'game-journal-archive',title:titles[section],...common(s),backdrop:'plain',
  body:'<p class="opening-progress">Entry '+(i+1)+' of '+lines.length+'</p><p class="opening-narrative">'+esc(lines[i])+'</p>',
  intro:lines[i],menu,menuTitle:titles[section],focus:menu[0]?.id};
}
function journalScreen(app: App): ScreenView {
  const s = session!.state;
  const latest = s.log.at(-1);
  const feature = (heading: string, text: string) => `<section class="journal-feature"><p class="journal-kicker">CAPTAIN'S LOG / JUMP ${s.turn}</p><h2>${esc(heading)}</h2><p>${esc(text)}</p></section>`;
  const log = feature('Latest recorded event', latest?.text ?? 'The expedition has begun. No events recorded yet.') + '<p class="journal-reading-hint">Open the full journal to read every entry, including the complete latest event.</p>';
  if(aapaJournalAvailable(s)){
    const sections:JournalSection[]=['timeline','evidence','ship-log','relationships','followups'];
    const titles:Record<JournalSection,string>={timeline:'Expedition timeline',evidence:'Evidence and case status','ship-log':'Ship log',relationships:'Faction relationships',followups:'Expedition follow-ups'};
    const location=SECTORS[s.sectorId].nodes[s.nodeId].name;
    const summary='Expedition journal at '+location+'. '+s.storyHistory.events.length+' committed history entries.';
    const full=sections.map(section=>'<h2 class="h-small">'+titles[section]+'</h2>'+aapaJournalPages(s,section).map(line=>'<p>'+esc(line)+'</p>').join('')).join('');
    return {id:'game-journal',title:'Expedition journal',...common(s),backdrop:'plain',intro:summary,
      menuTitle:'Log archive',body:feature('The Names We Carry',summary)+'<section class="journal-archive">'+full+'</section>',
      menu:[...sections.map(section=>action('journal-'+section,titles[section],()=>{
        app.ui['mission:journal-section']=section;delete app.ui['mission:journal-index'];setView(app,'journal-archive');
      })),action('back-main',s.phase==='ended'?'Back to expedition report':'Back',()=>setView(app,'main'))]};
  }
  const clueText: Record<string, string> = {
    ...SHORT_CLUES,
    source_key: 'Source key.',
    ...(s.campaign ? CAMPAIGN_CLUES : {}),
  };
  const flags = s.storyFlags.filter((f) => !/^c06_s\d_/.test(f)).map((f) => f.replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase()));
  const fac = { authority: 'Relay Authority', haulers: 'Free Haulers', choir: 'Choir of Silence' };
  return {
    id: 'game-journal',
    title: 'Journal',
    menuTitle: 'Log archive',
    ...common(s),
    backdrop: 'plain',
    body: `
      <div class="journal-objective">${goalLine(s)}</div>
      ${log}
      <section class="journal-archive">
      <h2 class="h-small">Clues (${s.clues.length})</h2>
      ${s.clues.length ? `<ul>${s.clues.map((c) => `<li>${esc(clueText[c])}</li>`).join('')}</ul>` : '<p>No clues yet. Clues unlock options at the end of the voyage.</p>'}
      ${s.campaign ? `<h2 class="h-small">Radio names</h2><dl class="kv">${RADIO_GLOSSARY.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
      ${s.campaign ? `<h2 class="h-small">Story notes</h2>${flags.length ? `<ul>${flags.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : '<p>None yet.</p>'}<p class="note">Story notes record what you chose. They change the epilogue context, not any control or bonus.</p>` : ''}
      <h2 class="h-small">Side stories</h2>
      ${storyHistory(s)}
      <h2 class="h-small">Relationships</h2>
      ${relationships(s)}
      <h2 class="h-small">Factions</h2>
      <ul>${(Object.keys(fac) as (keyof typeof fac)[]).map((k) => `<li>${fac[k]}: ${s.factionStanding[k] > 0 ? '+' : ''}${s.factionStanding[k]} (range −3 to +3; at +2 or more, prices drop)</li>`).join('')}</ul>
      <h2 class="h-small">Run</h2>
      <p>Difficulty ${esc(s.difficulty)}. Seed ${s.seed}. Jumps ${s.turn}. Enemies defeated ${s.stats.enemiesDefeated}.</p>
      <section class="logbox"><h2 class="h-small">Full log</h2><ol>${s.log.slice().reverse().map((l) => `<li class="tone-${l.tone}">${esc(l.text)}</li>`).join('')}</ol></section></section>`,
    menu: [...(s.phase==='bridge'?[action('journal-captain-log','Captain’s log',()=>openCaptainLog(app,'journal'),{description:'Current objective, urgent priorities and latest recorded event. Free to read.'})]:[]),action('back-main', 'Back', () => setView(app, 'main'))],
  };
}

// ------------------------------------------------------------------ encounter

/** ART05 named-crew scenes only show if the depicted crew are aboard and conscious. */
function sceneArt(s: GameState, art: string, scene?: Scene): string {
  if (scene?.art) {
    const a = scene.art;
    return a.crew.every((id) => s.crew.some((c) => c.id === id && c.status === 'ok')) ? a.path : a.fallback;
  }
  const alt: Record<string, { art: string; crew: string[] }> = {
    'events/derelict.png': { art: 'events/salvage_boarding.png', crew: ['nia'] },
  };
  const a = alt[art];
  if (a && a.crew.every((id) => s.crew.some((c) => c.id === id && c.status === 'ok'))) return a.art;
  return art;
}

/** A dialogue box: the speaker's portrait (when they are crew), name plate and words. */
function dialogue(s: GameState, speaker: string | undefined, text: string): string {
  const who = speaker ? s.crew.find((c) => speaker.startsWith(c.name)) ?? Object.values(CREW_DEFS).find(c => speaker.startsWith(c.name)) : undefined;
  return `<div class="dialogue">${who ? img(who.portrait, who.name, 'portrait') : ''}<div class="dialogue-text">${speaker ? `<p class="speaker">${esc(speaker)}</p>` : ''}${paras(text)}</div></div>`;
}

function encounterScreen(app: App): ScreenView {
  const s = session!.state;
  const enc = s.encounter!;
  const def = encounterDef(s)!;
  const scene = def.scenes[enc.sceneId];
  if (scene.shop) return dockScreen(app);
  const menu: MenuNode[] = [];
  if (enc.done) {
    menu.push(action('enc-continue', 'Continue to the bridge', () => act(app, { type: 'LEAVE' }), { description: 'Back to the bridge to plan your next jump.' }));
  } else {
    for (const ch of visibleChoices(s)) {
      const p = choiceProblem(s, ch);
      const preview = choicePreview(s, ch) + (enc.id === FINALE_ID ? finaleComment(s, ch.id) : '');
      menu.push(action(`ch-${ch.id}`, ch.label, () => act(app, { type: 'CHOOSE', choiceId: ch.id }), {
        enabled: !p,
        disabledReason: p ?? undefined,
        description: preview,
        confirm: choiceNeedsConfirm(s, ch) ? { title: `${ch.label}?`, body: preview, confirmLabel: 'Confirm' } : undefined,
      }));
    }
  }
  menu.push(group('enc-more', 'Ship, crew and pause', [
    action('enc-ship', 'Ship', () => setView(app, 'ship')),
    action('enc-crew', 'Crew', () => setView(app, 'crew')),
    action('enc-journal', 'Journal', () => setView(app, 'journal')),
    action('enc-pause', 'Pause menu', () => setView(app, 'pause')),
  ], 'Check the ship or crew before deciding. Looking is free.'));
  return {
    id: `game-enc-${enc.id}-${enc.sceneId}-${enc.done ? 'done' : 'open'}`,
    title: def.title,
    ...common(s),
    menuTitle: "Captain's orders",
    theatre: {
      art: asset(sceneArt(s, def.art, scene)),
      speaker: scene.speaker ?? Object.values(CREW_DEFS).find(c => scene.text.includes(c.name))?.name,
      portrait: (() => {
        const named = Object.values(CREW_DEFS).find(c =>
          scene.speaker ? scene.speaker.includes(c.name) : scene.text.includes(c.name));
        return named ? asset(named.portrait) : undefined;
      })(),
      alerts: alerts(s).join(' · '),
    },
    backdrop: def.backdrop,
    body: `<div class="encounter-view">
      ${img(sceneArt(s, def.art, scene), scene.title ?? def.title, 'scene')}
      ${enc.resultText ? `<div class="result" role="status"><h2 class="h-small">${isCadenceText(s) ? 'On arrival' : 'Result'}</h2>${paras(enc.resultText)}</div>` : ''}
      ${dialogue(s, scene.speaker, scene.text)}
      ${encounterLines(s, enc.id, enc.sceneId, def.start)}
      ${enc.done ? '' : '<p class="note">Costs and risks are shown on each choice. Looking at the ship, crew or journal costs nothing.</p>'}</div>
      <section class="encounter-choice-brief arrival-brief"><p>${esc(SECTORS[s.sectorId].nodes[s.nodeId].name)} · ${esc(nodeScan(s, SECTORS[s.sectorId].nodes[s.nodeId]))}</p></section>
      ${enc.done ? '' : '<section class="encounter-choice-brief"><h2>Choice details</h2>'+visibleChoices(s).map(ch=>{const problem=choiceProblem(s,ch);return '<p><strong>'+esc(ch.label)+'</strong>: '+esc(choicePreview(s,ch)+(enc.id===FINALE_ID?finaleComment(s,ch.id):''))+(problem?' Unavailable: '+esc(problem):'')+'</p>';}).join('')+'</section>'}`,
    intro: [def.title,enc.resultText,scene.text].filter(Boolean).join(" "),
    menu,
  };
}

/**
 * Hull repair amounts: 1, 5 and all, without repeats. Two options with the same amount
 * would share an id, and the scanner could not tell them apart.
 */
export function hullOptions(missing: number): [number, string][] {
  const out: [number, string][] = [[1, missing === 1 ? 'Repair the last 1 hull' : 'Repair 1 hull']];
  if (missing > 5) out.push([5, 'Repair 5 hull']);
  if (missing > 1) out.push([missing, `Repair all ${missing} hull`]);
  return out;
}

/** The full fuel plan for the dock's reading page. */
function fuelPlanText(s: GameState): string {
  const p = fuelPlan(s);
  if (!p) return '';
  return `<dt>Fuel plan</dt><dd>${p.toExit} fuel to leave ${esc(SECTORS[s.sectorId].name)}${p.toNextDock !== null ? `, then ${p.toNextDock} to reach the next dock` : ' at the final decision'}: ${p.need} in all. You have ${s.inventory.fuel}${p.short ? `; buy ${p.short} more here to be safe` : ''}.</dd>`;
}

/** One line on the dock itself: what is aboard and whether it is enough. */
function dockFuelLine(s: GameState): string {
  const p = fuelPlan(s);
  const plan = !p ? '' : ` · Plan needs ${p.need} fuel: ${p.short ? `<strong class="dock-short">${p.short} short</strong>` : 'enough'}`;
  return `<p class="dock-fuel">Aboard: <strong>${s.inventory.fuel}</strong> fuel, <strong>${s.inventory.supplies}</strong> supplies${plan}</p>`;
}

/** Ask before undocking short of fuel, but only when it matters: no jump is possible, or
 * the dock can still sell some of what the plan needs. */
function undockConfirm(s: GameState): ConfirmSpec | undefined {
  const p = fuelPlan(s);
  const stuck = cannotJump(s);
  const canBuy = affordableFuel(s, p?.short ?? 1);
  if (!stuck && !(p?.short && canBuy)) return undefined;
  return {
    title: 'Undock short of fuel?',
    body: [
      stuck ? `You have ${s.inventory.fuel} fuel. That is not enough for any jump from here.` : `You have ${s.inventory.fuel} fuel. The plan needs ${p!.need}: you are ${p!.short} short.`,
      canBuy ? `You can still buy ${canBuy} here for ${purchaseCost(s, 'fuel', canBuy)} scrap.` : 'You cannot buy more here with the scrap you have.',
    ].join(' '),
    confirmLabel: 'Undock anyway',
    cancelLabel: 'Stay at the dock',
  };
}

function dockScreen(app: App): ScreenView {
  const s = session!.state;
  const balance = (delta: number) => `Scrap goes from ${s.inventory.scrap} to ${s.inventory.scrap + delta}.`;
  const buy = (item: 'fuel' | 'supplies' | 'parts' | 'hull' | 'recruit', label: string, qty = 1, desc = '', id = `buy-${item}-${qty}`) => {
    const p = session!.problem({ type: 'BUY', item, qty });
    const total = purchaseCost(s, item, qty);
    const change = item === 'recruit' ? 'A new crew member will join.'
      : item === 'hull' ? `Hull goes from ${s.ship.hull} to ${s.ship.hull + qty}.`
      : `${item === 'parts' ? 'Spare parts go' : item === 'fuel' ? 'Fuel goes' : 'Supplies go'} from ${s.inventory[item]} to ${s.inventory[item] + qty}.`;
    return action(id, `${label} — ${total} scrap`, () => {
      if (item !== 'recruit') return act(app, { type: 'BUY', item, qty });
      // Only present a committed hire. Page turns never replay the transaction.
      if (!session!.dispatch({ type: 'BUY', item, qty }, { quiet: true })) return;
      const report = session!.lastReport.join('\n\n');
      app.go(() => ({
        id: 'crew-talk', title: recruit.name, backdrop: 'deep_space',
        body: `<section class="encounter-view"><div class="dialogue"><div class="dialogue-text">${paras(report)}</div></div></section>`,
        intro: report,
        menu: [action('hire-return', 'Return to dock', () => setView(app, 'main'))],
      }));
    }, {
      enabled: !p,
      disabledReason: p ?? undefined,
      confirm: p ? undefined : {
        title: `${label}?`,
        body: `${change} ${balance(-total)}`,
        confirmLabel: `Spend ${total} scrap`,
      },
      description: `${desc}${desc ? ' ' : ''}Stock ${stockLeft(s, item) > 50 ? 'unlimited' : stockLeft(s, item)}. You have ${s.inventory.scrap} scrap.`,
    });
  };
  const missing = s.ship.hullMax - s.ship.hull;
  const sellP = session!.problem({ type: 'SELL', item: 'parts' });
  const debtP = session!.problem({ type: 'PAY_DEBT' });
  const recruit = CREW_DEFS[dockRecruit(s)];
  const skillLine = (Object.entries(recruit.skills) as [string, number][]).filter(([, v]) => v >= 2).map(([k, v]) => `${k} ${v}`).join(', ');
  // One purchase for everything the plan still needs: same units, prices and stock as buying singly.
  const plan = fuelPlan(s);
  const planBuy = affordableFuel(s, plan?.short ?? 0);
  const menu: MenuNode[] = [
    group('dock-buy', 'Trade fuel, supplies, parts', [
      ...(plan && planBuy > 1 ? [buy('fuel', `Buy ${planBuy} fuel ${planBuy === plan.short ? 'for' : 'towards'} the plan`, planBuy, `The plan needs ${plan.need} fuel; you have ${s.inventory.fuel}.`, 'buy-fuel-plan')] : []),
      buy('fuel', 'Buy 1 fuel'),
      buy('supplies', 'Buy 1 supplies'),
      buy('supplies', 'Buy 3 supplies', 3),
      group('dock-parts', 'Spare parts: buy or sell', [
        buy('parts', 'Buy 1 spare part'),
        action('dock-sell', `Sell 1 spare part — +${PRICES.sellParts} scrap`, () => act(app, { type: 'SELL', item: 'parts' }), {
          enabled: !sellP, disabledReason: sellP ?? undefined,
          confirm: sellP ? undefined : {
            title: 'Sell 1 spare part?',
            body: `Spare parts go from ${s.inventory.parts} to ${s.inventory.parts - 1}. ${balance(PRICES.sellParts)}`,
            confirmLabel: `Sell for ${PRICES.sellParts} scrap`,
          },
        }),
      ], `You have ${s.inventory.parts}. Buy for ${shopPrice(s, 'parts')} scrap, sell for ${PRICES.sellParts}.`),
    ], `Fuel ${PRICES.fuel}, supplies ${PRICES.supplies}, spare part ${PRICES.parts} scrap. Sell a part for ${PRICES.sellParts}.`),
    group('dock-hull', `Repair hull (${s.ship.hull}/${s.ship.hullMax})`, hullOptions(missing).map(([qty, label]) => buy('hull', label, qty)), `${PRICES.hull} scrap per hull point.`),
    buy('recruit', `Hire ${recruit.name} (${recruit.role})`, 1, `${recruit.role}; ${skillLine}. Trait: ${TRAITS[recruit.trait].name}: ${TRAITS[recruit.trait].text}`),
    hardwareMenu(app),
  ];
  if (s.debt) menu.unshift(action('dock-debt', `Pay tow debt (${s.debt} scrap)`, () => act(app, { type: 'PAY_DEBT' }), {
    enabled: !debtP, disabledReason: debtP ?? undefined,
    confirm: debtP ? undefined : {
      title: 'Clear the tow debt?',
      body: `Tow debt goes from ${s.debt} to 0. ${balance(-s.debt)}`,
      confirmLabel: `Pay ${s.debt} scrap`,
    },
  }));
  const context=aapaDockContext(s);
  menu.push(group('dock-more', context?'Ship, crew, records, pause':'Ship, crew, pause', [
    action('enc-ship', 'Ship (repair systems, power)', () => setView(app, 'ship')),
    action('enc-crew', 'Crew (rest free here, treat)', () => setView(app, 'crew')),
    action('enc-journal', 'Journal', () => setView(app, 'journal')),
    action('enc-pause', 'Pause menu', () => setView(app, 'pause')),
    ...(context?[action('dock-trade-log','Trade history',()=>openTradeLog(app,'main'),{description:context})]:[]),
  ]));
  menu.push(action('dock-leave', 'Undock', () => act(app, { type: 'LEAVE' }), { description: 'Return to the bridge. You can dock again before jumping.', confirm: undockConfirm(s) }));
  const def = encounterDef(s)!;
  return {
    id: 'game-dock',
    title: context?SECTORS[s.sectorId].nodes[s.nodeId].name:def.title,
    intro:context,
    dockArt: asset(def.art),
    menuTitle: 'Dock services',
    ...common(s),
    backdrop: def.backdrop,
    body: `<section class="dock-summary"><p class="dock-balance">${s.inventory.scrap} scrap available${s.debt ? ` · ${s.debt} owed` : ''}</p><p>Fuel ${shopPrice(s,'fuel')} · Supplies ${shopPrice(s,'supplies')} · Parts ${shopPrice(s,'parts')} scrap</p>${dockFuelLine(s)}<p>Hull repairs ${shopPrice(s,'hull')} scrap per point. Crew rest is free.</p></section><div class="encounter-view">
      ${img(def.art, def.title, 'scene')}
      ${encounterLines(s, s.encounter!.id, 'shop', 'shop')}
      ${dialogue(s, def.scenes.shop.speaker, def.scenes.shop.text)}
      <section class="mfd" aria-label="Trade terms"><h2 class="h-small amber">Trade terms</h2><dl class="kv">
        <dt>Your scrap</dt><dd>${s.inventory.scrap}${s.debt ? ` (owing ${s.debt})` : ''}</dd>
        <dt>Prices</dt><dd>Fuel ${shopPrice(s, 'fuel')}, supplies ${shopPrice(s, 'supplies')}, spare part ${shopPrice(s, 'parts')}, hull ${shopPrice(s, 'hull')} per point, hire ${shopPrice(s, 'recruit')}. Sell a part for ${PRICES.sellParts}.</dd>
        <dt>Hardware</dt><dd>${esc(hardwareLine(s))}</dd>
        <dt>Crew rest</dt><dd>Resting at the dock is free and clears all fatigue (Crew screen).</dd>
        ${fuelPlanText(s)}
      </dl></section></div>`,
    menu,
  };
}

// ------------------------------------------------------------------ consumables on the bridge

function bridgeItemsMenu(app: App, items: ConsumableDef[]): MenuNode {
  const s = session!.state;
  const nodes = items.map((c) => {
    const n = s.equipment.cargo[c.id];
    const one = (id: string, label: string, target: { targetId?: string; system?: SystemId }, desc: string, what = `${label}.`) => {
      const p = session!.problem({ type: 'USE_ITEM', itemId: c.id, ...target });
      return action(id, label, () => act(app, { type: 'USE_ITEM', itemId: c.id, ...target }), {
        enabled: !p,
        disabledReason: p ?? undefined,
        description: desc,
        confirm: { title: `Use ${c.name}?`, body: `${what} One ${c.name} is used (${n} → ${n - 1}).`, confirmLabel: 'Use' },
      });
    };
    const kind = targetKind(c);
    const label = `${c.name} (${n})`;
    if (kind === 'crew') {
      return group(`it-${c.id}`, label, living(s).map((cr) => one(`it-${c.id}-${cr.id}`, `${c.name} for ${cr.name}`, { targetId: cr.id },
        `HP ${cr.hp}/${cr.hpMax}, morale ${cr.morale}, fatigue ${cr.fatigue}${cr.status === 'down' ? ', incapacitated' : ''}.`)), consumableSummary(c));
    }
    if (kind) {
      const rooms = kind === 'room' ? SYSTEM_IDS.filter((x) => s.ship.systems[x].integrity < 3) : kind === 'fire' ? s.ship.fires : s.ship.breaches;
      return group(`it-${c.id}`, label, rooms.length
        ? rooms.map((x) => one(`it-${c.id}-${x}`, `${c.name} on ${SYSTEM_NAMES[x]}`, { system: x }, `${SYSTEM_NAMES[x]} integrity ${s.ship.systems[x].integrity}/3.`))
        : [action(`it-${c.id}-none`, 'Nothing to use it on', () => undefined, { enabled: false, disabledReason: kind === 'room' ? 'Nothing is damaged.' : kind === 'fire' ? 'No fires.' : 'No breaches.' })], consumableSummary(c));
    }
    return one(`it-${c.id}`, label, {}, consumableSummary(c), `${consumableSummary(c).split('. ')[0]}.`);
  });
  return group('br-items', `Use an item (${items.reduce((n, c) => n + s.equipment.cargo[c.id], 0)})`, nodes, 'Consumables from the hold. Free on the bridge.');
}

// ------------------------------------------------------------------ hardware (CONTENT04)

function loadoutPanel(s: GameState): string {
  const w = installedWeapon(s);
  const mod = installedModule(s);
  const ups = installedUpgrades(s);
  const hold = Object.entries(s.equipment.cargo).map(([id, n]) => `${ITEMS[id].name}${n > 1 ? ` ×${n}` : ''}`);
  return `<section class="mfd" aria-label="Loadout"><h2 class="h-small amber">Loadout</h2><dl class="kv">
    <dt>Weapon</dt><dd>${esc(w.name)}: ${esc(weaponSummary(w))}</dd>
    <dt>Utility</dt><dd>${mod ? `${esc(mod.name)}: ${esc(moduleSummary(mod))}` : 'Empty'}</dd>
    <dt>Upgrades</dt><dd>${ups.length ? ups.map((u) => `${esc(u.name)}: ${esc(upgradeSummary(u))}`).join(' ') : 'None'} (${ups.length}/${LIMITS.upgradeSlots} mounts)</dd>
    <dt>Hold</dt><dd>${hold.length ? esc(hold.join(', ')) : 'Empty'} (${cargoUnits(s)}/${LIMITS.unequippedItemUnits}). Hardware is changed at a dock.</dd>
  </dl></section>`;
}

/** A crew member's gear, what it does, and whether it is working now. */
function gearLine(s: GameState, c: GameState['crew'][number]): string {
  const g = gearOf(s, c.id);
  if (!g) return 'No gear.';
  const off = gearSuppressed(c);
  return `Gear: ${g.name}${off ? ` (not working: ${off})` : ''}. ${gearSummary(g)}`;
}

function hardwareLine(s: GameState): string {
  const stock = Object.entries(dockStock(s)).filter(([, n]) => n > 0).map(([id]) => `${ITEMS[id].name} ${ITEMS[id].priceScrap} scrap`);
  const mod = installedModule(s);
  const ups = installedUpgrades(s).map((u) => u.name);
  return `Installed: ${installedWeapon(s).name}${mod ? ` and ${mod.name}` : ', no utility module'}; upgrades ${ups.length ? ups.join(', ') : 'none'} (${ups.length}/${LIMITS.upgradeSlots}); crew gear ${Object.keys(s.equipment.gear).length ? Object.entries(s.equipment.gear).map(([c, g]) => `${ITEMS[g].name} on ${s.crew.find((x) => x.id === c)?.name.split(' ')[0] ?? '?'}`).join(', ') : 'none'}. Hold ${cargoUnits(s)}/${LIMITS.unequippedItemUnits}. For sale: ${stock.length ? stock.join(', ') : 'nothing'}.`;
}

/** Effect text for an item: weapons are compared with the installed one. */
function itemDetail(s: GameState, it: ItemDef): string {
  if (it.category === 'weapon') return `${weaponSummary(it as WeaponDef)} ${compareWeapon(s, it as WeaponDef)}`;
  if (it.category === 'module') {
    const cur = installedModule(s);
    return `${moduleSummary(it as ModuleDef)}${cur && cur.id !== it.id ? ` Replaces your ${cur.name}.` : ''}`;
  }
  if (it.category === 'gear') return `${gearSummary(it as GearDef)} ${GEAR_CONDITIONS}`;
  if (it.category === 'consumable') return `${consumableSummary(it as ConsumableDef)} You carry ${s.equipment.cargo[it.id] ?? 0}/${LIMITS.maxConsumableStack}.`;
  if (it.category === 'upgrade') {
    const swap = upgradeSwapTarget(s, it.id);
    return `${upgradeSummary(it as UpgradeDef)}${swap && swap !== it.id ? ` Replaces your ${ITEMS[swap].name} (same mount).` : ''}`;
  }
  return '';
}

/** How a weapon compares with the installed one, in words. */
function compareWeapon(s: GameState, w: WeaponDef): string {
  const cur = installedWeapon(s);
  if (cur.id === w.id) return 'Same as your installed weapon.';
  const a = cur.effect.params;
  const b = w.effect.params;
  const best = (p: typeof a) => p.damage[1];
  const diff = best(b) - best(a);
  return `Compared with your ${cur.name}: ${diff === 0 ? 'same' : diff > 0 ? `${diff} more` : `${-diff} less`} damage at power 2${b.pierce !== a.pierce ? `, pierce ${b.pierce} instead of ${a.pierce}` : ''}${b.cp !== a.cp ? `, ${b.cp} CP instead of ${a.cp}` : ''}${b.cooldown !== a.cooldown ? `, cooldown ${b.cooldown} instead of ${a.cooldown}` : ''}.`;
}

function hardwareMenu(app: App): MenuNode {
  const s = session!.state;
  const cur = installedWeapon(s);
  const shop: MenuNode[] = [];
  const hold: MenuNode[] = [];
  const fitted: MenuNode[] = [];
  for (const [id, n] of Object.entries(dockStock(s))) {
    const it = ITEMS[id];
    if (n < 1 || !isEnabled(it, !!s.campaign)) continue;
    const detail = itemDetail(s, it);
    const p = session!.problem({ type: 'BUY_ITEM', itemId: id });
    shop.push(action(`hw-buy-${id}`, `Buy ${it.name} — ${it.priceScrap} scrap`, () => act(app, { type: 'BUY_ITEM', itemId: id }), {
      enabled: !p,
      disabledReason: p ?? undefined,
      description: `${it.description} ${detail} Goes to the hold (${cargoUnits(s)}/${LIMITS.unequippedItemUnits}). You have ${s.inventory.scrap} scrap.`,
      confirm: {
        title: `Buy ${it.name}?`,
        body: `Pay ${it.priceScrap} scrap (${s.inventory.scrap} → ${s.inventory.scrap - it.priceScrap}). It goes to the hold (${cargoUnits(s) + 1}/${LIMITS.unequippedItemUnits} items). ${it.category === 'gear' ? 'Give it to a crew member afterwards from this menu.' : it.category === 'consumable' ? 'Use it from the bridge or in combat.' : 'Install it afterwards from this menu.'}`,
        confirmLabel: 'Buy',
      },
    }));
  }
  for (const [id, n] of Object.entries(s.equipment.cargo)) {
    const it = ITEMS[id];
    const opts: MenuNode[] = [];
    if (it.category === 'weapon' || it.category === 'module' || it.category === 'upgrade') {
      const swapId = it.category === 'upgrade' ? upgradeSwapTarget(s, id) : null;
      const old = it.category === 'weapon' ? cur : it.category === 'module' ? installedModule(s) : swapId ? ITEMS[swapId] : null;
      const ip = session!.problem({ type: 'INSTALL_ITEM', itemId: id });
      const emptyLabel = it.category === 'upgrade' ? 'Install on a free mount' : 'Install in the utility slot';
      opts.push(action(`hw-install-${id}`, old ? `Install, replacing ${old.name}` : emptyLabel, () => act(app, { type: 'INSTALL_ITEM', itemId: id }), {
        enabled: !ip,
        disabledReason: ip ?? undefined,
        description: itemDetail(s, it),
        confirm: {
          title: `Install ${it.name}?`,
          body: `${old
            ? `${old.name} is removed and goes to the hold. The hold stays at ${cargoUnits(s)}/${LIMITS.unequippedItemUnits}.`
            : `It leaves the hold (${cargoUnits(s) - 1}/${LIMITS.unequippedItemUnits} after).`} No scrap is spent.${it.category === 'upgrade' ? ' New capacity starts empty: nothing is refilled.' : ''}`,
          confirmLabel: 'Install',
        },
      }));
    }
    if (it.category === 'gear') {
      for (const c of s.crew.filter((x) => x.status !== 'dead')) {
        const oldId = s.equipment.gear[c.id];
        const ep = session!.problem({ type: 'EQUIP_GEAR', itemId: id, crewId: c.id });
        opts.push(action(`hw-equip-${id}-${c.id}`, `Give to ${c.name}${oldId ? `, replacing ${ITEMS[oldId].name}` : ''}`, () => act(app, { type: 'EQUIP_GEAR', itemId: id, crewId: c.id }), {
          enabled: !ep,
          disabledReason: ep ?? undefined,
          description: `${c.role}, ${c.station ? SYSTEM_NAMES[c.station] : 'standby'}. Morale ${c.morale}, fatigue ${c.fatigue}.${gearSuppressed(c) ? ` It would not work now: ${gearSuppressed(c)}.` : ''} ${oldId ? ITEMS[oldId].name + ' returns to the hold.' : 'Gear leaves the hold.'} No scrap spent. ${gearSummary(it as GearDef)}`,
          // Reversible gear assignment: show the consequence before selection, no extra prompt.

        }));
      }
    }
    const sp = session!.problem({ type: 'SELL_ITEM', itemId: id });
    opts.push(action(`hw-sell-${id}`, `Sell — +${it.sellScrap} scrap`, () => act(app, { type: 'SELL_ITEM', itemId: id }), {
      enabled: !sp,
      disabledReason: sp ?? undefined,
      confirm: {
        title: `Sell ${it.name}?`,
        body: `You get ${it.sellScrap} scrap (${s.inventory.scrap} → ${s.inventory.scrap + it.sellScrap}). The yard will not sell it back.`,
        confirmLabel: 'Sell',
      },
    }));
    const cannot = ['weapon', 'module', 'upgrade'].includes(it.category) ? session!.problem({ type: 'INSTALL_ITEM', itemId: id }) : null;
    hold.push(group(`hw-hold-${id}`, `${it.name} (in hold${n > 1 ? `, ${n}` : ''})`, opts, `${itemDetail(s, it) || it.description}${cannot ? ` Cannot install now: ${cannot}` : ''}`));
  }
  for (const u of installedUpgrades(s)) {
    const rp = session!.problem({ type: 'REMOVE_ITEM', slot: 'upgrade', itemId: u.id });
    fitted.push(action(`hw-remove-${u.id}`, `Remove ${u.name} to the hold`, () => act(app, { type: 'REMOVE_ITEM', slot: 'upgrade', itemId: u.id }), {
      enabled: !rp,
      disabledReason: rp ?? undefined,
      description: upgradeSummary(u),
      confirm: {
        title: `Remove ${u.name}?`,
        body: `It goes to the hold (${cargoUnits(s) + 1}/${LIMITS.unequippedItemUnits}). Any capacity it gave is lost, and values above the new maximum are cut down.`,
        confirmLabel: 'Remove',
      },
    }));
  }
  for (const [crewId, gid] of Object.entries(s.equipment.gear)) {
    const c = s.crew.find((x) => x.id === crewId);
    const g = ITEMS[gid];
    if (!c || !g) continue;
    const dead = c.status === 'dead';
    const rp = session!.problem({ type: 'REMOVE_ITEM', slot: 'gear', crewId });
    fitted.push(action(`hw-unequip-${crewId}`, dead ? `Recover ${g.name} from ${c.name}'s effects` : `Take ${g.name} from ${c.name} to the hold`, () => act(app, { type: 'REMOVE_ITEM', slot: 'gear', crewId }), {
      enabled: !rp,
      disabledReason: rp ?? undefined,
      description: dead ? `${c.name} is dead, so it does nothing. Recover it to reuse or sell it.` : gearSummary(g as GearDef),
      confirm: {
        title: dead ? `Recover ${g.name}?` : `Take ${g.name} from ${c.name}?`,
        body: `It goes to the hold (${cargoUnits(s) + 1}/${LIMITS.unequippedItemUnits}).${dead ? '' : ` ${c.name} will have no gear.`}`,
        confirmLabel: dead ? 'Recover' : 'Take',
      },
    }));
  }
  const mod = installedModule(s);
  if (mod) {
    const rp = session!.problem({ type: 'REMOVE_ITEM', slot: 'utility' });
    fitted.push(action('hw-remove-module', `Remove ${mod.name} to the hold`, () => act(app, { type: 'REMOVE_ITEM', slot: 'utility' }), {
      enabled: !rp,
      disabledReason: rp ?? undefined,
      description: `${moduleSummary(mod)} Leaves the utility slot empty; you can sell it from the hold.`,
      confirm: {
        title: `Remove ${mod.name}?`,
        body: `It goes to the hold (${cargoUnits(s) + 1}/${LIMITS.unequippedItemUnits}). The utility slot will be empty until you install a module.`,
        confirmLabel: 'Remove',
      },
    }));
  }
  fitted.unshift(action('hw-installed', `Installed: ${cur.name}${mod ? ` and ${mod.name}` : ''}`, () => app.announce(`${cur.name}: ${weaponSummary(cur)}${mod ? ` ${mod.name}: ${moduleSummary(mod)}` : ' No utility module.'}`), {
    description: `${weaponSummary(cur)} To remove it, install another weapon: the ship always keeps one.${mod ? ` ${mod.name}: ${moduleSummary(mod)}` : ' Utility slot empty.'} Upgrades: ${installedUpgrades(s).map((u) => u.name).join(', ') || 'none'}.`,
  }));
  const holdUnits = cargoUnits(s);
  const forSale = shop.length;
  const items: MenuNode[] = [
    group('hw-shop', `For sale (${forSale})`, forSale ? shop : [action('hw-shop-none', 'Nothing left for sale', () => undefined, { enabled: false, disabledReason: 'This dock has sold out.' })], `One of each kind of equipment, seeded per dock. You have ${s.inventory.scrap} scrap.`),
    group('hw-hold', `In the hold (${holdUnits}/${LIMITS.unequippedItemUnits})`, hold.length ? hold : [action('hw-hold-none', 'The hold is empty', () => undefined, { enabled: false, disabledReason: 'Buy or remove something first.' })], 'Install, give to crew, or sell.'),
    group('hw-fitted', 'Installed and worn', fitted, 'Weapon, module, upgrades and crew gear. Remove or take items to the hold.'),
  ];
  return group('dock-gear', 'Hardware', items, hardwareLine(s));
}

// ------------------------------------------------------------------ pause

function pauseScreen(app: App): ScreenView {
  const s = session!.state;
  const label = session!.slot === 'tutorial' ? 'tutorial' : 'expedition';
  const back: ScreenFn = (a) => {
    a.ui.view = 'pause';
    return playScreen(a);
  };
  return {
    id: 'game-pause',
    title: 'Paused',
    ...common(s),
    backdrop: 'plain',
    body: `<p>Your ${label} is saved automatically after each decision. Nothing happens while you are here.</p>
      <p>${esc(session!.saveFailed ? 'Warning: the last save failed (browser storage unavailable or full). Your progress may not survive closing the page.' : 'Last decision saved.')}</p>`,
    focus: 'pa-resume',
    menu: [
      action('pa-resume', 'Resume', () => setView(app, 'main')),
      action('pa-settings', 'Settings', () => app.go(settingsScreen(back, 'Back to pause menu'))),
      action('pa-replay', 'Repeat last message', () => {
        const t = session!.lastReport.join(' ') || 'Nothing to repeat yet.';
        app.announce(t);
      }, { description: 'Reads the last result again.' }),
      action('pa-help', 'I Need Help', () => app.callForHelp(), { description: 'Says I need help, please, twice, even when ordinary speech is off.' }),
      action('pa-quit', 'Save and return to title', () => saveAndQuit(app), { description: session!.slot === 'tutorial' ? 'Your tutorial is saved separately. Choose Resume tutorial at the title to return.' : 'Your expedition is saved first; choose Continue expedition to return.' }),
      action('pa-abandon', `Abandon this ${label}`, () => {
        store.clear(session!.slot);
        session = null;
        app.go(titleScreen);
      }, {
        danger: true,
        confirm: { title: `Abandon this ${label}?`, body: 'The save will be deleted and cannot be recovered. Settings are kept.', confirmLabel: 'Abandon' },
      }),
    ],
  };
}

/**
 * Save, then leave. If the save fails, the session is kept and the player chooses: stay,
 * retry, export the save as a file, or leave without saving (confirmed) (DSQA03).
 */
function saveAndQuit(app: App): void {
  const s = session;
  if (!s) return;
  if (s.persist()) {
    session = null;
    app.go(titleScreen);
    app.announce(s.slot === 'tutorial'
      ? 'Tutorial saved. Choose Resume tutorial to return. Continue expedition opens your separate expedition.'
      : 'Expedition saved. Choose Continue expedition to return.');
    return;
  }
  app.play('blocked');
  app.openModal({
    id: 'save-failed',
    title: 'Could not save',
    body: '<p>The browser refused to save (storage may be full, blocked or in private mode). Your game is still open and nothing has been lost yet.</p><p>You can stay, try again, export the save as a file, or leave without saving.</p>',
    focus: 'sf-cancel',
    menu: [
      action('sf-cancel', 'Cancel: stay in the game', () => undefined),
      action('sf-retry', 'Try saving again', () => saveAndQuit(app)),
      action('sf-export', 'Export the save as a file', () => {
        const ok = downloadText(`dead-signal-${s.slot}-save.json`, s.exportText());
        app.announce(ok ? 'Save file exported to your downloads.' : 'Export failed in this browser.');
        saveAndQuit(app);
      }, { description: 'Downloads a file you can import later.' }),
      action('sf-leave', 'Return to title without saving', () => {
        session = null;
        app.go(titleScreen);
      }, { danger: true, confirm: { title: 'Leave without saving?', body: 'Progress since the last successful save will be lost.', confirmLabel: 'Leave without saving' } }),
    ],
  });
}

/** Offer text as a downloaded file. Returns false if the browser cannot. */
function downloadText(filename: string, text: string): boolean {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ debrief

/** Take a lost run up again from a restore point. Nothing is dispatched, so nothing is awarded. */
function retryRun(app: App, kind: 'fight' | 'dock'): void {
  const { slot, retry } = session!;
  session = new Session(structuredClone(retry[kind]!), slot, store, app, kind === 'fight' ? retry : { dock: retry.dock });
  session.persist();
  app.ui.view = 'main';
  for (const k of Object.keys(app.ui)) if (k.startsWith('mission:')) delete app.ui[k];
  const s = session.state;
  app.announce(kind === 'fight' ? `The fight with ${s.combat!.enemy.name} starts again.` : `Back at ${SECTORS[s.sectorId].nodes[s.nodeId].name}, as you arrived.`);
  app.go(playScreen);
}

function retryActions(app: App): MenuNode[] {
  const { fight, dock } = session!.retry;
  if (session!.state.result?.outcome !== 'defeat') return [];
  return [
    ...(fight ? [action('db-retry-fight', 'Try this fight again', () => retryRun(app, 'fight'), {
      description: `${fight.combat!.enemy.name}, round 1. Hull ${fight.ship.hull}/${fight.ship.hullMax}.`,
    })] : []),
    ...(dock ? [action('db-retry-dock', 'Return to last dock', () => retryRun(app, 'dock'), {
      description: `${SECTORS[dock.sectorId].nodes[dock.nodeId].name}. Hull ${dock.ship.hull}/${dock.ship.hullMax}, ${dock.inventory.fuel} fuel, ${dock.inventory.scrap} scrap.`,
    })] : []),
  ];
}

function debriefScreen(app: App): ScreenView {
  const s = session!.state;
  const r = s.result!;
  const sec = SECTORS[s.sectorId];
  const route = s.stats.route.map((id) => sec.nodes[id]?.name ?? nodeName(id)).join(' → ');
  const fate = crewFates(s);
  const tut = s.tutorial;
  const aftermath=aapaCombatAftermath(s);
  const retries = retryActions(app);
  const fresh = app.records.newIn(s), found = app.records.counts();
  const finds = [...(fresh.ending ? ['this ending'] : []), ...(fresh.clues.length ? [`${fresh.clues.length === 1 ? 'clue' : 'clues'} ${fresh.clues.map((id) => CLUE_NAMES[id]).join(', ')}`] : [])];
  const news = finds.length ? `New to your record: ${finds.join('; ')}.` : '';
  const endingLines=aapaEndingLines(s);
  if(endingLines.length&&!app.ui['mission:ending-report'])return endingTransmissionScreen(app,s,endingLines);
  return {
    id: 'game-debrief',
    title: r.outcome === 'victory' ? 'Debrief: expedition complete' : 'Debrief: expedition lost',
    status: statusBar(s),
    backdrop: r.ending ? 'relay_field' : 'deep_space',
    body: `
      ${defeatLines(s)}
      <h2 class="ending-title">${esc(r.title)}</h2>
      ${news ? `<p class="record-news">${esc(news)}</p>` : ''}
      ${paras(r.text)}
      ${aftermath.map(line=>`<p class="aapa-battle-aftermath">${esc(line)}</p>`).join('')}
      ${s.director?'':epilogue(s)}
      ${r.ending ? `<p class="note">Ending: ${esc(r.ending)}${r.endingVariantId ? ` (${esc(ENDING_VARIANTS[r.endingVariantId]?.title ?? r.endingVariantId)})` : ''}. Endings found: ${found.endings} of ${found.allEndings}.</p>` : ''}
      <h2 class="h-small">Crew</h2><ul>${fate}</ul>
      ${Object.keys(s.stories).length ? `<h2 class="h-small">Side stories</h2>${storyHistory(s)}` : ''}
      ${Object.values(s.trust).some((v) => v !== 0) ? `<h2 class="h-small">Relationships</h2>${relationships(s)}` : ''}
      <h2 class="h-small">Route</h2><p>${esc(route)}</p>
      <h2 class="h-small">Run statistics</h2>
      <dl class="kv">
        <dt>Difficulty</dt><dd>${esc(s.difficulty)}</dd>
        <dt>Jumps</dt><dd>${s.stats.jumps}</dd>
        <dt>Fuel used</dt><dd>${s.stats.fuelUsed}</dd>
        <dt>Supplies used</dt><dd>${s.stats.suppliesUsed}</dd>
        <dt>Scrap earned</dt><dd>${s.stats.scrapEarned}</dd>
        <dt>Enemies defeated</dt><dd>${s.stats.enemiesDefeated}</dd>
        <dt>Retreats</dt><dd>${s.stats.retreats}</dd>
        <dt>Hull damage taken</dt><dd>${s.stats.hullLost}</dd>
        <dt>Clues found</dt><dd>${s.clues.length} of ${s.campaign ? 4 : 3}</dd>
        ${s.campaign ? `<dt>Faction standing</dt><dd>Relay Authority ${s.factionStanding.authority}, Free Haulers ${s.factionStanding.haulers}, Choir of Silence ${s.factionStanding.choir}</dd>` : ''}
      </dl>`,
    intro: [r.title+'. '+r.text,...aftermath,news].filter(Boolean).join(' '),
    focus: retries[0]?.id ?? (endingLines.length?'db-ending-read':'db-new'),
    menu: [
      ...retries,
      ...(endingLines.length?[action('db-ending-read','Read ending again',()=>{delete app.ui['mission:ending-report'];delete app.ui['mission:ending-index'];app.go(playScreen);})]:[]),
      ...(aapaJournalAvailable(s)?[action('db-journal','Expedition journal',()=>setView(app,'journal'))]:[]),
      action('db-new', tut ? 'Start a real expedition' : 'New expedition', () => {
        // With a retry on offer the save stays until a new run really replaces it.
        if (!retries.length || tut) store.clear(session!.slot);
        session = null;
        app.go(launchScreen);
      }),
      action('db-title', 'Return to title', () => {
        if (!retries.length) store.clear(session!.slot);
        session = null;
        app.go(titleScreen);
      }),
    ],
  };
}

/** Reading and repeating an ending is UI-only; no reducer or save action. */
export function endingTransmissionScreen(app:App,s:GameState,lines=aapaEndingLines(s)):ScreenView {
 const key='mission:ending-index';
 const i=Math.max(0,Math.min(Number(app.ui[key]??0),lines.length-1));
 const move=(index:number)=>{app.ui[key]=index;app.render();app.announce(lines[index]);};
 const menu:MenuNode[]=[];
 if(i<lines.length-1)menu.push(action('db-ending-next','Continue transmission',()=>move(i+1)));
 if(i>0)menu.push(action('db-ending-previous','Previous transmission',()=>move(i-1)));
 menu.push(action('db-ending-repeat','Repeat transmission',()=>app.announce(lines[i])));
 menu.push(action('db-ending-report','View expedition report',()=>{app.ui['mission:ending-report']=true;app.go(playScreen);}));
 return {id:'game-debrief',title:'The Names We Carry',status:statusBar(s),backdrop:'deep_space',
  body:'<p class="opening-progress">Transmission '+(i+1)+' of '+lines.length+'</p><p class="opening-narrative">'+esc(lines[i])+'</p>',
  intro:lines[i],menu,menuTitle:'Ending transmission',focus:menu[0]?.id};
}

// ------------------------------------------------------------------ save recovery

function recoveryScreen(slot: SlotKind, error: string, raw: string): ScreenFn {
  return (app) => {
    const backup = store.loadBackup(slot);
    return {
      id: 'recovery',
      title: 'Save problem',
      backdrop: 'plain',
      body: `<p>Your saved ${slot} could not be loaded: <strong>${esc(error)}</strong></p>
        <p>Nothing has been deleted. ${backup ? 'A last-known-good copy from one decision earlier is available.' : 'No backup copy is available.'}</p>`,
      menu: [
        action('rec-backup', 'Load the last good copy', () => {
          const st = store.restoreBackup(slot);
          if (st) continueRun(app, slot);
        }, { enabled: !!backup, disabledReason: 'No backup copy exists.' }),
        action('rec-show', 'Show the damaged save data', () => {
          app.openModal({
            id: 'raw',
            title: 'Damaged save data',
            body: `<p>The complete damaged save (${raw.length} characters). Use Export or Copy on the previous screen to keep it.</p><textarea readonly rows="6" class="rawsave" aria-label="Damaged save data">${esc(raw)}</textarea>`,
            menu: [action('raw-ok', 'Close', () => undefined)],
          });
        }),
        action('rec-export', 'Export the damaged save as a file', () => {
          app.announce(downloadText(`dead-signal-${slot}-damaged-save.json`, raw) ? 'Damaged save exported to your downloads, complete and unchanged.' : 'Export failed in this browser.');
        }, { description: 'Downloads the complete save text, unchanged.' }),
        action('rec-copy', 'Copy the damaged save to the clipboard', async () => {
          try {
            await navigator.clipboard.writeText(raw);
            app.announce('Copied the complete damaged save to the clipboard.');
          } catch {
            app.announce('This browser would not allow copying. Use Export instead.');
          }
        }),
        action('rec-delete', 'Delete it and go to the title', () => {
          store.clear(slot);
          app.go(titleScreen);
        }, { danger: true, confirm: { title: 'Delete the damaged save?', body: 'This cannot be undone.', confirmLabel: 'Delete' } }),
        action('rec-back', 'Back to title (keep everything)', () => app.go(titleScreen)),
      ],
    };
  };
}

export { ENCOUNTERS, TRAITS, jumpFuelCost };

/** One authored line at a time; reading and scanning never commit a story action. */
export function missionScreen(app:App,s:GameState):ScreenView {
 const d=s.director!,scene=episodeScene(AAPA_EPISODES,d.cursor.node);
 const ep=AAPA_EPISODES.episodes.find(e=>e.id===scene.episode)!;
 const lines=aapaMissionLines(scene.id,d.picks);
 if(scene.id==='other.memorial'){
   const recording=memorialRecording(s);
   if(recording && recording.id===d.picks.at(-1)?.recordingId){
     lines.push('Pre-launch recording. '+recording.name+': “'+recording.line+'”');
     lines.push(recording.share?'Permission recorded for the expedition memorial.':'Private crew playback only.');
   }
 }
 const contract=aapaContractTransition(s);if(contract)lines.unshift(contract);
 const aftermath=aapaCombatAftermath(s);
 if(aftermath.length)aftermath.splice(-1,0,...patrolVoices(s));
 if(scene.id==='vault.arrival' && aftermath.length){
  // Retreat commits the neutral exit and the jump together. Replay the
  // intermediate response and Bell's message before the arrival response.
  const exit=aapaMissionLines('shores.exit',d.picks.slice(0,-1));
  lines.unshift(...aftermath,...exit);
 }else lines.push(...aftermath);
 lines.push(...aapaEarlierDecisionLines(s),...aapaCharacterMemoryLines(s),...aapaShipHistoryLines(s));
 if(scene.id==='finale.test')lines.push(d.consoleTest==='passed'?'Readout: The synthetic test passed. No connection has been opened.':'Readout: The synthetic test failed. All connections remain isolated.');
 if(scene.id==='return.personal'){
  if(d.passengers)lines.push('Passenger transfer: '+(d.passengers.status==='transferred'?'Seven passengers transferred safely.':'Transfer is not confirmed.'));
  for(const c of s.crew.filter(c=>c.status==='dead'))lines.push(c.name+' was lost during the expedition.');
  if(d.facts.includes('ferryman.tug_requested'))lines.push('The tug received the rescue request. Outcome unverified.');
  if(d.resolution?.aid)lines.push('Voluntary aid route agreed. Deliveries not yet confirmed.');
 }
 if(!lines.length)lines.push('Mission computer: '+ep.title+'.');
 lines.push(...crewExchange(s));
 const key='mission:'+scene.id;
 const i=Math.max(0,Math.min(Number(app.ui[key]??0),lines.length-1));
 const ready=i===lines.length-1;
 const choices=availableDirectorChoices(s);
 const travel=directorTravelChoice(s);
 const menu:MenuNode[]=[];
 const choose=(id:string)=>{
  if(act(app,{type:'DIRECTOR_CHOOSE',choiceId:id})){
   delete app.ui[key];
   const committed=session!.state.director!.picks.at(-1);
   if(committed?.resumeTo)delete app.ui['mission:'+committed.resumeTo];
   setView(app,'main');
  }
 };
 if(!ready)menu.push(action('mission-next','Continue transmission',()=>{app.ui[key]=i+1;app.render();app.announce(lines[i+1]);}));
 if(ready){
  for(const c of choices)menu.push(action('mission-'+c.id,c.label,()=>choose(c.id),{description:c.preview,confirm:c.id==='finale.shutdown.1'?{title:'Permanently disable the index?',body:c.preview,confirmLabel:'Confirm shutdown'}:undefined}));
  if(travel)menu.push(action('mission-depart','Authorise departure',()=>{if(act(app,{type:'DIRECTOR_DEPART',choiceId:travel.id}))setView(app,'nav');},{description:'Opens navigation. Normal jump costs apply.'}));
  if(d.pendingTravel)menu.push(action('mission-nav','Navigate',()=>setView(app,'nav')));
  if(scene.route==='contract'&&narrativeSafeStop(s))menu.push(action('mission-contract','Review agreement',()=>{if(act(app,{type:'DIRECTOR_CONTRACT'}))setView(app,'main');}));
  const optional=availableOptionalEpisodes(s);
  if(optional.length)menu.push(group('mission-optional','Optional encounters',optional.map(id=>action('mission-ep-'+id,AAPA_EPISODES.episodes.find(e=>e.id===id)!.title,()=>{if(act(app,{type:'DIRECTOR_OPTIONAL',episodeId:id}))setView(app,'main');}))));
 }
 if(i>0)menu.push(action('mission-previous','Previous transmission',()=>{app.ui[key]=i-1;app.render();app.announce(lines[i-1]);}));
 menu.push(action('mission-repeat','Repeat transmission',()=>app.announce(lines[i])));
 menu.push(group('mission-ship','Ship and crew',[
  action('mission-captain-log','Captain’s log',()=>openCaptainLog(app)),
  action('mission-repair','Ship systems',()=>setView(app,'ship')),
  action('mission-crew','Crew',()=>setView(app,'crew')),
  ...(isDockHere(s)?[action('mission-dock','Visit supply dock',()=>act(app,{type:'REVISIT_DOCK'}))]:[]),
  action('mission-journal','Journal',()=>setView(app,'journal')),
  action('mission-pause','Pause menu',()=>setView(app,'pause'))
 ]));
 const cinematic=cinematicDescriptor(s);
 return {id:'game-mission-'+scene.id,title:ep.title,...common(s),backdrop:'deep_space',
  theatre:cinematic?{art:asset('ships/wayfarer.png'),cinematic,speaker:'Expedition illustration',alerts:alerts(s).join(' · ')}:undefined,
  body:'<p class="opening-progress">Transmission '+(i+1)+' of '+lines.length+'</p><p class="opening-narrative">'+esc(lines[i])+'</p>',
  previousLines:lines.slice(Math.max(0,i-3),i),intro:lines[i],menu,menuTitle:'Mission computer',focus:menu[0]?.id};
}
