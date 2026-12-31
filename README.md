# DEAD SIGNAL

*The universe went quiet. Your ship didn't.*

A single-player, offline-capable, turn-based space survival roguelite for the browser. You captain the salvage ship **Wayfarer** in 2187, after the interstellar relay network collapsed.

The game is designed around **one- or two-switch play**: no mouse, extra keys or timed reactions required for core decisions. Choose routes, balance fuel and supplies, rescue survivors, recruit crew, manage ship systems and resolve tactical encounters at your own pace. Your discoveries and decisions influence the expedition's ending. This is an in-development game.

- [Play Dead Signal](https://southernadd-cmyk.github.io/deadsignal/) (GitHub Pages, deployed from `main`)
- Play through the [Switch Game Hub](https://southernadd-cmyk.github.io/switch/) to use the shared accessibility preferences, individual local player saves and four gameplay achievements.
- Design specification: [docs/DEAD_SIGNAL_BUILD_PLAN.md](docs/DEAD_SIGNAL_BUILD_PLAN.md)
- Implementation decisions and deviations: [docs/DECISIONS.md](docs/DECISIONS.md)

## Setting and licence

The [MIT licence](LICENSE) covers this game's own source code only. It does not cover the story, dialogue or SCP setting described here.

Dead Signal is an unofficial fan game set in **Ad Astra Per Aspera** (AAPA), a shared canon of the [SCP Foundation wiki](https://scp-wiki.wikidot.com/ad-astra-per-aspera-hub). The SCP Foundation, its Extrasolar Activities Division and the AAPA setting are the work of the SCP wiki's authors, licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The game's story and dialogue text (`content/dead-signal/`) builds on that canon and is shared under **CC BY-SA 3.0** too. The story bible and editorial notes are in [docs/narrative-editorial/EDITORIAL_REVIEW.md](docs/narrative-editorial/EDITORIAL_REVIEW.md).

## Controls and getting started

1. Choose **Tutorial** to practise controls without overwriting your saved expedition, or create a New expedition. Select a length and difficulty.
2. At the bridge, review crew and resources, choose a destination, and decide how to deal with each encounter. In combat, review enemy intent and commit a round when ready. Reports, dialogue and the reading station expose long text in pages.
3. Each committed decision saves your expedition; use Pause to save and leave, then Continue expedition to resume. From the title, Exit game returns to the Hub when embedded.

| Mode | Move | Select |
|---|---|---|
| One switch (standalone default) | Wait for the automatic highlight (2.0 s per item by default, adjustable 0.5–8 s standalone) | Press your switch to choose |
| Two switches | Next switch moves the highlight | Select switch chooses |
| Pointer / touch | — | Click or tap a button |

Standalone settings cover scan speed, first-item pause, repeat-press filter (0–1000 ms), speech, text size (18/22/26 px), high contrast and reduced motion. Settings are stored on this device. In the Hub, key mapping is handled by the Hub's switch calibration settings rather than the game's standalone key bindings.

When embedded, the Hub's scan, voice and display preferences are applied, including supported input filtering, parking, speech wait, highlight colour, larger text, high contrast and reduced motion. The individual profile save contract keeps your expedition and tutorial separate from another local player's progress. These are local browser saves, not online accounts, and clearing browser storage can remove progress. The [Hub accessibility guide](https://github.com/southernadd-cmyk/switch/blob/main/accessibility.md) explains the shared control and save conventions. Browser tests use keyboard-equivalent switch presses; this documentation update does not establish physical-device access or WCAG conformance.

## Hub accessibility acceptance (DS-A01–A13)

Reviewed [Benny's accessibility guide](https://github.com/NARBEHOUSE/Narbehouse.github.io/blob/main/bennyshub/ACCESSIBILITY.md), blob e879152ad11b56f7c6082027cd94a0e42d5645ab. The controls table above describes the player-facing switch roles. In a same-origin Hub frame, shared managers supply access preferences. Auto Scan uses the player's selection switch and, when configured, an optional Pause switch; manual scan uses Next and Select. Separate-origin hosting does not inherit Hub storage.

| Area | Evidence / remaining work |
| --- | --- |
| Switch input and preferences | DS-A01–02 and A07, PRs #153–154, #159: simulated same-origin preferences, reverse scanning, input cancellation. A13 restricts local settings to supported Hub values; standalone remapping stays separate. |
| Choice scanner | A03, A06, A12, PRs #155, #158, #164: blank, brake, parking and parent focus regression. Exhaustive navigation and nested row-local scan policy remain to be verified. |
| Speech | A04, A08, PRs #156, #160: simulated speech completion/interruption and emergency speaker routing. Real speaker output and manual navigation during Help need testing. |
| Confirmations | A05, PR #157: direct journal and reversible gear assignment; resource and destructive safeguards retained. |
| Native keyboard | WCAG-01g, PR #187: trusted Switch Game Hub session, native Tab/Shift+Tab, Enter/Space, focus restoration, reading station, cancel and profile-save continuity in automated Chromium tests. Actual Hub acceptance is tracked separately. |
| Exit | A06 adds confirmed title-to-Hub message; actual host integration unverified. |
| Layout | Existing responsive and fixed-page browser regressions. Device-specific visual accessibility unverified. |
| Difficulty | A10–11, PRs #162–163: emergency hull, crew, critical-system, repair and fuel recovery. Full campaign completion still needs testing. |
| Graphics | A09, PR #161: shared quality resolver and three renderer profiles. Actual live inheritance, resize budget, first-launch readiness and target-device performance need dedicated validation. |

This is a partial acceptance record, not certification. This milestone record describes the listed acceptance tests, not an exhaustive assessment of the current release. Hardware, audio, host embedding and device-specific checks should be recorded separately.

## Native keyboard navigation in the Switch Game Hub

Enable **Keyboard navigation** in the Switch Game Hub's advanced accessibility settings, then launch Dead Signal. Tab and Shift+Tab move real browser focus; Enter or Space activates the focused button. The same menus, reading station, confirmation dialogs and profile saves are available. The session does not run automatic or step scanning, and the saved switch preferences are retained for a normal switch launch. Standalone controls and Benny's Hub switch controls are unchanged.

The manifest advertises keyboard navigation v1. CI runs the native journey with a simulated same-origin Hub parent; after Pages deployment, the same journey runs against the exact published build. This is not physical switch testing or a WCAG certification; real Switch Game Hub integration is verified separately.

## Relaxed difficulty

Choose Relaxed when launching an expedition. It uses Story difficulty's starting supplies and damage reduction, adds emergency treatment instead of permanent crew death, restores the hull and crew when defeat would otherwise occur, and provides critical-system repair and fuel when necessary on the bridge. Decisions, combat and story endings remain meaningful. Standard, Story and Hard retain their existing rules. Relaxed is not a guarantee of every narrative outcome; complete campaign playtesting is pending.

## What's playable

**Short expedition** (roughly 10–15 minutes): one handcrafted sector (The Drift), 6 jumps from Cinder Station to Relay Kappa-7. It has salvage, a rescue-or-strip dilemma, a signal anomaly, a mandatory raider fight (retreat allowed), a repair dock with trading and recruiting, and a final relay with three endings unlocked by clues. Also: crew stations, XP and level-ups, power management, repairs, autosave after every decision, and a debrief.

**Full campaign** (DS07c; roughly 45–75 minutes, can be resumed): choose **Length → Full campaign** on the launch screen. It has three CONTENT06 sectors: the Drift, the Shattered Relay and the Quiet Beyond. Each sector has 9 nodes: forks, a guaranteed dock, an archive, a guardian (pass under free escort, show a credential, or fight) and an exit. Pool events are drawn without repeats from 118 CONTENT01/03 encounters. Some make skill checks, and the preview states who rolls and the real odds. The campaign ends at LANTERN with Restore, Isolate or Destroy and five ending variants, each previewed before you confirm. Skill-check gear is sold only in campaigns, where it has checks to help with. The full campaign is the default on the launch screen; the short Drift expedition remains selectable.

**Endings, clues and credits** on the title screen opens a lasting record of the endings reached and clues found across every expedition. Found ones can be read again; the rest show only that they exist. Each hub player has their own, stored apart from the expedition save.

On the ordinary campaign bridge, select Journal → Captain’s log for a short, paged current objective, up to three urgent ship or crew priorities, the latest recorded event and current stores. In the narrative preview the existing Captain’s log also shows the last recorded choice. Reading never advances the expedition or makes a decision.

At a dock, the fuel plan shows fuel aboard, the estimated requirement along the cheapest route and any shortfall. When stock and scrap allow, **Buy N fuel for the plan** (or **towards the plan**) buys the affordable amount in one transaction; leaving the dock with insufficient fuel prompts for confirmation when appropriate. If the Wayfarer cannot jump, emergency tow or the available dock is prioritised on the bridge and navigation menu. These are planning aids, not guaranteed forecasts: they do not change travel costs or combat rules.

In combat the concise intent line shows the enemy’s current action, damage and target alongside the projected outcome if you commit. Attack leads directly to its targets. When the previous round’s orders are still valid, **Repeat last orders** queues them again; review and commit the round yourself. An intentional empty round remains under **Plan, pause**.

**The Names We Carry** is an experimental Ad Astra Per Aspera narrative expedition exposed by the standalone developer preview flag `?aapaPreview=1`; it is not the default campaign. It includes an authored mission computer, crew check-ins, logs, and decisions about isolated gateways. The ordinary short and full campaigns remain available.

Crew (DS08, CONTENT02): twelve characters with their own traits. Eight join through campaign rescues, and docks hire Sana (slice) or Rafi (campaign). In sectors 2 and 3, crew at level 2 or higher offer **personal stories**, and pairs who have served together offer **relationship stories** that change trust (−2 to +2). These are optional downtime on the bridge, never during an event or fight. Open them from the bridge notice or from **Crew → Stories**, and choose **Later** to keep your place or **Decline** to drop one for good. Crew also say short lines about what is happening (narrative01 N08 and CONTENT02). Each line appears with the speaker's portrait and is kept in the journal; turn off **Announce crew voice lines** in Settings → Audio to stop them being read out.

Survival systems (DS06): telegraphed fire and hull breaches, damage control, morale and fatigue effects, crew incapacitation with a rescue window, an emergency tow, and a field patch so a wrecked bridge never leaves you stuck.

Enemies (DS07a): the full CONTENT05 roster with tactical AI. Pattern enemies telegraph exactly. Adaptive enemies choose each round by a deterministic policy, and their future intents are labelled as forecasts. Every enemy's doctrine, moves and counterplay can be read on screen and through an Inspect action.

Weapons (DS07b-1): the 12 CONTENT04 weapons. Docks sell one seeded weapon, and Hardware lets you buy, install (an atomic swap) and sell. Each weapon's damage, pierce, shield drain, ion interrupt, cooldown and parts cost are shown before you choose. Utility modules (DS07b-2): all 12 CONTENT04 modules, one slot. They cover repair, shields, decoys, scans, oxygen, healing, marks, firefighting and power. Each has uses per fight and a cooldown.

Ship upgrades (DS07b-3): all 12 CONTENT04 upgrades on two mounts. They cover hull, shield and oxygen capacity (starting empty), the reactor coil, ablative plating, faster shields, a reserve cell, evasion nozzles, a scrubber, a sterile medbay, and thrusters for one discounted jump per sector.

Consumables (DS07b-4): all 12 CONTENT04 single-use items. They cover hull patches, oxygen, healing and revival, morale, rest, room repair, fire and breach capsules, and shield charges. Use them from the bridge for free, or in combat as a crew order.

Crew gear (DS07b-5): one item per crew member. The 7 gear items with effects in the current sectors are live: pilot harness, gunnery sight, engineer toolkit, medical satchel, armoured suit, fatigue monitor and morale recorder. The navigation chart and the skill-check gear wait for content that uses them.

Balance simulations: `npm run balance` plays 3000 seeded slice runs and 1500 full campaigns with five scripted policies, plus an equipment-against-enemy arena, then writes [docs/BALANCE.md](docs/BALANCE.md). It is local only and not part of CI. Findings and recommendations are in docs/DECISIONS.md. Simulations don't replace human playtesting.

## 3D tactical presentation

DS09-4 uses the original procedurally generated 3D15 scenes for the bridge, chart, encounters and combat. All decisions remain ordinary semantic buttons under the same one- and two-switch scanning controls. **Settings → Graphics** can switch 3D off to retain the original artwork and text layout.

DS09-5 adds animated **replay of the last committed combat round**, using snapshots and event types emitted where the normal reducer actually resolves actions. The replay may show player weapon fire, enemy attacks, shields, repairs, scans, interruptions, destruction and retreat. It is presentation only: gameplay has already committed and saved before it plays. During combat, **Plan, pause → Skip combat animation** replaces the existing report shortcut until the clip is skipped, keeping the six original top-level actions accessible. On results screens, **Skip combat animation** is the first switch-scannable action. Other decisions remain available; graphics-off bypasses replay, while reduced motion shows its final frame with the usual combat report. A reload discards the animation but keeps the saved result. Enemy attacks that do not identify a weapon use a neutral energy effect rather than an invented gun. See [combat replay integration contract](docs/presentation3d/LIVE_COMBAT_REPLAY.md).

DS09-6 adds **12 weapon-specific procedural effects**, drawn only for the weapon actually installed and fired: distinct beams, pulses, projectiles, ion arcs and heavy shots. Hull reactions and scorched plating scale with source-confirmed damage; a subsystem-outage flash appears only on a real disabling hit. A compact live combat readout shows both ships' hull and shields within the viewport (desktop and narrow mobile), without adding mandatory input or duplicate gameplay rules. See [DS09-6 art and HUD contract](docs/presentation3d/WEAPON_FX.md).

DS09-7 polishes the event-synchronised combat camera with eased attacker-to-impact framing, bounded movement and reduced-motion static framing. The replay scheduler now avoids redundant GPU/Canvas draws, caps WebGL playback at 30 frames per second and the software renderer at 20, and freezes cosmetic time when a tab is inactive. The new multi-seed CPU sampling benchmark runs in CI and reports median and tail timings; these are **not** physical GPU/FPS measurements. See [DS09-7 camera and performance contract](docs/presentation3d/CAMERA_PERFORMANCE.md).

DS09-8 is a **complete cockpit UI redesign**, not a palette swap: a single visual hierarchy (ship telemetry → large exterior feed → mission log → tactile command deck), new frame/labels, more legible survival values, and a consistent treatment of title, settings, pause and dialogue screens. The same semantic menu nodes, action IDs, narration, focus styles and one-/two-switch scan controls remain underneath the new visual structure. All layouts reflow for phones and large text; the graphics-off presentation is still fully playable. See [cockpit redesign acceptance and layout contract](docs/presentation3d/COCKPIT_REDESIGN.md).

DS09-9 increases the legibility of the top ship-status strip for low-vision players. The strip is **entirely text-first** (no stat icons or decorative diamond/stamp), with enlarged value numerals and labels, thicker Hull/Shield/Oxygen bars and Fuel/Supplies/Scrap/Parts/Crew in a separate row. The brand is simplified to **DEAD SIGNAL / WAYFARER**. Larger user-selected text and phone widths reflow the stats into multiple columns without hiding any live values. Source status logic, warnings, saves and switch controls are unchanged. Unit and Chromium checks cover labels, contrast, oversize text and no horizontal overflow.

The Wayfarer’s updated command-hardware console applies the same visual language to the bridge, navigation chart, engineering, crew, journal, combat, dock and encounter screens. Recessed command keys, framed instruments and separated route labels improve the presentation without changing underlying decisions, including the graphics-off view.

Automated tests cover authored replay snapshots, terminal outcomes, persistence isolation and keyboard-emulated switch access. Actual GPU performance, hardware switches and spoken quality require hands-on verification.

## DS10-2: redesigned, screen-by-screen navigation

DS10-2 replaces the previous overflow-lock approach with a real layout: a 3D scene alongside accessible command keys on phones, and a dedicated mission-report view that never requires scrolling. Reports and long ship inventories are divided into complete **semantic DOM pages**, not shifted scroll columns. The **Read mission / status** control opens a page with Next/Previous, ship resources and Return to game actions. Modals use the same page system; no narrative lines or game choices should be silently clipped.

A separate test constructs a 44-entry mission report and visits every page at desktop, tablet and enlarged-text phone sizes, verifying the opening and final lines. No save, RNG, switch timing or combat semantics change. See [the redesigned fixed-view acceptance contract](docs/DS10_REDESIGN.md).

## DS10-1: background — early fixed-screen navigation

The DS10-1 milestone introduced a **fixed-screen approach** at supported viewport sizes; DS10-2 above supersedes the earlier overflow-lock implementation. There are no scrollable mission-text, menu, status, dialogue or modal panels. A global **Read mission / ship status** switch-scanned control opens a dedicated reading station: choose **Next text page**, **Previous text page**, **Ship resources and condition**, or **Return to game actions**. This temporarily replaces the action deck without adding entries to the six-choice combat menu, preserving **Commit**, **Plan / pause** and the other original key locations.

At phone widths and very short/zoomed windows, the default view prioritises **six large readable action buttons**. A switch-accessible **Views / Read** key opens the full 3D scene, mission text, or detailed ship status as separate fixed pages. On tablets the 3D scene and command deck remain visible together, with mission text on demand. Nothing is stacked into a long scrolling page. The phone header keeps Hull/Shield/Oxygen prominent; all Fuel/Supplies/Scrap/Parts/Crew values remain available through **Read ship resources and condition**. Reduced motion, graphics-off and keyboard-emulated one/two-switch input still work. Modal messages use explicit page commands when their content exceeds the visible area; dialogs remain fully keyboard/switch controllable.

This is a display-only change: it does not advance time, affect combat, modify saves or change scanner timing. The precise acceptance contract and limitations are in [fixed-screen accessibility](docs/DS10_FIXED_SCREEN.md). See browser tests at 1440×900, 1024×768, 390×844 and 360×740 (26px text).

## Development

```
npm install
npm run dev        # local dev server
npm test           # unit tests (Vitest)
npm run build      # typecheck + production build into dist/
npm run test:e2e   # Playwright end-to-end tests (needs `npx playwright install chromium`)
```

Node version is pinned in `.nvmrc`. The build uses a relative base path, so it works under `/deadsignal/` on GitHub Pages.

## Testing honesty

The automated end-to-end tests drive the game with **keyboard events that emulate switches** as well as native Tab/Shift+Tab/Enter/Space navigation in Chromium. They are not physical switch testing. Playthroughs with real one- and two-switch hardware are a separate human release gate (DS10). The automated tests do not independently verify the current release on physical devices or the quality of audible speech.

The Hub maintainer reported testing the versions then listed on 23 December 2026 with a Pretorian SimplyWorks Switch Set in Chrome on Windows 11, in both one- and two-switch use. See the [dated Hub hardware report](https://github.com/southernadd-cmyk/switch/blob/main/accessibility.md#evidence-available). This does not certify later versions.

## Art

Original art packs ART01–ART06 live under `public/assets/`, with generator sources and previews in `art-source/`. Missing art falls back to labelled placeholders.

## Individual hub profile saves
When launched using profile saves v1, Dead Signal keeps each player's expedition, tutorial, last-known-good recovery copies and game-specific settings under that player's save namespace. Starting a new expedition, restoring a backup or importing a save changes only the active profile. The host still controls shared scan and speech preferences. Existing standalone saves are preserved without automatic copying. Unsupported hosts continue using the original save keys.
