# DEAD SIGNAL: 3D game UI design brief (UI3D-01)

**For:** ChatGPT, producing the 3D presentation and UI design pack.
**From:** the DEAD SIGNAL owner and Claude (integration).
**Date:** 2026-12-13.
**Status:** approved direction. Follow it exactly. If something here is impossible, say so in your handover notes; do not quietly do something else.

Read the whole brief before producing anything. Sections marked **MUST** are acceptance criteria: a delivery that breaks one is rejected, however good it looks.

---

## 0. The one-paragraph version

DEAD SIGNAL is a turn-based space survival game played with **one or two switches** (the browser receives only `Space` and `Enter`). We are replacing a web-page-like UI with a **real game screen**:
- a full-window **Three.js stage** that is always alive (ship, space, scene);
- a thin **HUD** over it;
- a **command deck** of big numbered action cards along the bottom;
- a collapsible **transcript** panel.

The 3D is **presentation only**. It never decides anything, never needs a pointer, never waits on timing, and always has a text and static fallback. The accessibility rules are Benny's Hub guidelines (source: `NARBEHOUSE/Narbehouse.github.io`, `bennyshub/ACCESSIBILITY.md`), summarised in §2. They are not optional decoration. The test for every screen:

> **Can the player get from launch, through every menu, into a fight, out to the pause menu, into settings, and back, alone, using one switch?**

---

## 1. Audit of the current UI (what you are replacing, and why)

Measured on the live build at 1366×768.

| Screen | What works | What fails |
|---|---|---|
| Title | Strong key art; clear menu | The layout is a web page: a hero image plus a sidebar of boxed links. Nothing moves; there is no sense of place. |
| Bridge | The 2D ship cutaway (rooms, crew badges) is the best thing in the game | The goal, location and log sit *below* the cutaway inside a scrolling panel, so the log is cut off at 768 px height. The actions are a right-hand sidebar. |
| Navigation | A clear node graph with costs in the actions | It is a flat 2D diagram on a blank panel. The route a card would take is not linked to the scanned card (both routes look equally lit). |
| Encounter | Scene art and a crew dialogue box | Walls of text; the choices are in a sidebar far from the scene. |
| Combat | Plan slots, enemy-intent card, projection line | **1,519 px of content in a 624 px panel** (about 2.4 screens to scroll), roughly 420 words on screen, ships are small static sprites, and some action cards are **54 px tall (under the 64 px minimum)**. |
| Everywhere | Stable action ids, Cancel-first confirms, high contrast, a large-text reflow and speech already exist | The screens read as a website: a document-style scrolling body and a sidebar menu. |

**Input-contract gaps.** Claude fixes these in the engine (§10); you design for the fixed behaviour:
- Presses act on **keydown**. Benny's rule is **act on release**. The one exception is the Space brake, which freezes on keydown.
- There is **no blank park step (-1)**, no parking and no Space brake.
- **Auto-scan (one switch) is the default.** Benny's default is **two switches (auto-scan off), 2 s**.
- Scan speed is 0.5–8 s in 0.5 s steps. Benny's is **1 / 2 / 3 / 4 / 5 s**.
- Speech is **off** by default. For many players speech *is* the interface.
- There is no **I Need Help** item in the pause menu.

---

## 2. Non-negotiable accessibility rules (MUST)

These come from Benny's guidelines and the DEAD SIGNAL plan. Each one is a pass/fail check on your delivery.

### 2.1 Input
1. **Two keys only.** `Space` = next, `Enter` = select (two-switch mode). In one-switch mode the highlight advances on its own and `Enter` selects. **No third input**: no Escape, arrows, letters, mouse wheel or gestures are *required* for anything.
2. **Nothing happens on a timer that the player must react to.** No countdowns, quick-time events, auto-advancing text, or a choice that expires. Every choice waits indefinitely.
3. **Act on release**, never keydown, for selection. You will not implement input; just never design a UI whose meaning depends on a press being short.
4. **Mouse and touch must work in parallel**, as plain clickable/tappable DOM controls: for caregivers, and for players using iOS Switch Control or eye gaze, where a tap is the *only* route. **Never** make the 3D canvas the only way to choose something. **No canvas picking** (raycast clicks) for any required action.
5. **The game owns the scan.** Your 3D layer must not create focusable elements, `tabindex`, or its own key listeners. It receives "card X is highlighted" from the game and reacts visually.

### 2.2 Choice scanning shape
6. Every root menu starts on a **blank park step (-1)**: no card highlighted, and Enter does nothing there. Design a visible **status host** (a small fixed area, not a card) that can show `Parked` and `Paused`. Nothing else shows there.
7. **The highlighted card must be unmistakable:**
   - a filled amber background;
   - a **≥ 6 px outline**;
   - a ▶ marker before the label;
   - an underlined label.

   **Colour plus thickness plus shape, never colour alone.**
8. **Brake-paused state:** the highlighted card gets a **dotted outline** (instead of solid). There is **no "Paused" badge on the card**.
9. **Disabled cards** stay in place, visibly different (hatched or dashed, 60% contrast), and show their reason in text. The scanner skips them.
10. **Sub-menus** (groups) scan their items plus one **Back stop** after the last item. On the Back stop, no card is filled: a **dashed outline surrounds the whole row**. Rows have no visible Back button of their own.
11. **At most 6 cards** visible in the deck at once, the primary action first. Longer lists become groups. Pause sits **last** in play scans, never between the player and their main action.
12. **Confirmations:**
    - a dialog with **Cancel first** (and initially highlighted after -1);
    - the scan is **trapped inside the dialog**;
    - plain words saying what will happen ("This starts the jump. It costs 1 fuel and 1 supplies.").
    - Any one-way door (leaving the game, a mouse-only screen) is behind this.

### 2.3 Visual
13. **Card targets ≥ 96 px tall** on desktop and **≥ 64 px** on a 768 px-wide tablet. Card gap ≥ 16 px. A near miss must not look like the chosen card.
14. **Text contrast ≥ 7:1** for body text on its actual backing, and **≥ 4.5:1** for large text. Text **never sits directly on the 3D scene**: always on a solid or ≥ 85% opaque panel.
15. **Never signal state by colour alone:** danger, disabled, selected, damaged and enemy intent each carry an icon or shape plus a text word.
16. **Text sizes** follow the player's text-size setting: 18 / 22 / 26 / 32 px base. At 26 px and above the layout must still fit with **no horizontal scroll** and **no text over the 3D**. Design the reflow (§4.4).
17. **High-contrast mode:**
    - a pure black backdrop behind every panel;
    - white text;
    - a yellow focus outline;
    - textures and glows off;
    - the 3D drops to flat, unlit, high-contrast materials.

    Design it; do not leave it to us.

### 2.4 Motion
18. **Reduced motion** (system setting or in-game) shows the **final frame** of every camera move and effect. No idle camera drift and no parallax. Starfield and engine glow stay **static**.
19. **No flashing** more than **3 times per second**, ever. **No full-screen white flashes.** Explosions are bright but brief and never full-frame.
20. **No camera shake by default.** If you provide it, it is off by default, ≤ 4 px equivalent, and has a setting.
21. **The scan highlight never waits for an animation.** Card highlights change within one frame. 3D responses to a highlight (outline ring, camera ease) may animate for ≤ 400 ms but must never block input or delay the next scan step.

### 2.5 Speech
22. **Speech is the game's single speech owner.** Your layer **never calls `speechSynthesis`** and never plays voice audio.
23. **Every card has a short spoken label** (≤ 8 words) plus an optional description. Design label text short: at a 1 s scan speed a long label becomes a drone.

---

## 3. The screen: one stage, five layers

Every screen in the game uses the **same skeleton**. Consistency is accessibility: a player who learns one screen has learned them all. Draw it at 1920×1080 and specify it in percentages.

```
┌──────────────────────────────────────────────────────────────────────┐
│ A  HUD BAR  (hull · shield · oxygen gauges | fuel supplies scrap     │ 7% height
│             parts crew counters | sector name | status host)         │
├────────────────────────────────────────────────┬─────────────────────┤
│                                                │ D  TRANSCRIPT       │
│ B  3D STAGE (full window behind everything;    │    (collapsible;    │
│    this region is its unobstructed view)       │    ship's log,      │
│                                                │    dialogue, combat │
│   C  CONTEXT PANEL (anchored top-left inside   │    report)          │
│      the stage: title of screen, 1–3 lines,    │    24% width        │
│      or the dialogue box with portrait)        │                     │
├────────────────────────────────────────────────┴─────────────────────┤
│ E  COMMAND DECK  (≤ 6 numbered action cards, one row; card detail    │ 22% height
│    line under the row showing the focused card's full description)   │
└──────────────────────────────────────────────────────────────────────┘
```

- **A. HUD bar.** It is always visible during a run.
  - Hull, shield and oxygen are **segmented gauges plus a number** ("Hull 24/30").
  - Fuel, supplies, scrap, parts and crew are icon-plus-number counters.
  - A danger state (hull ≤ 10, oxygen ≤ 3, fuel ≤ 2) adds a **warning triangle icon and the word LOW**, not just red.
  - The **status host** sits at the right end. It shows only `Parked` or `Paused`, with an icon.
- **B. 3D stage.** The Three.js canvas fills the window behind A, C, D and E. Its *safe view* is the area not covered by panels, so camera framing must keep the subject inside that area.
- **C. Context panel.** The screen title (e.g. "COMBAT · ROUND 3") plus **at most 3 short lines**, or the dialogue box: portrait 96 px, speaker name, the line. It must never grow to a scrolling document. Long content goes in D or into a dedicated **Read** card.
- **D. Transcript.**
  - It shows the ship's log, the dialogue history and the full combat report.
  - It is collapsed by default to a 1-line "last event" strip.
  - A **Log** card (inside the Pause/More group) expands it as a full-screen readable panel with its own scan (Previous page, Next page, Back).
  - **It is never a required scan stop.**
- **E. Command deck.**
  - Cards are numbered 1–6, each showing: number, ▶ when focused, label (bold, ≤ 4 words), and a one-line cost or summary ("1 fuel · 1 supplies").
  - A **detail line** under the deck shows the focused card's full description and any disabled reason.
  - Card states: normal, **focused**, **focused + brake-paused** (dotted), disabled, **danger** (a red-bordered icon plus the word "Risky", in addition to the colour), and **group** (a › chevron plus "more").

---

## 4. Layout rules

1. **No page scroll, ever**, at 1280×720 and up at 18–22 px text. The game is a fixed stage.
2. **Breakpoints.** These are **container queries in em**, not media queries in rem: rem ignores the text-size setting.
   - **Wide** (≥ 70 em): the layout in §3.
   - **Medium** (50–70 em): D collapses to its strip permanently and opens as an overlay. The deck is still one row of up to 6.
   - **Narrow or large text** (< 50 em, e.g. phone portrait or 32 px text): A becomes two compact rows, B takes the top 40%, C sits under B (not over it), and E becomes a **vertical list** of full-width cards, each ≥ 64 px. Only the **card list** scrolls, inside its own region, and the focused card is always scrolled into view.
3. The 3D stage **re-frames** for each breakpoint. Provide camera framing per breakpoint for every scene (§5).
4. Panel style: dark glass (`rgba(6,12,18,0.88)`), a 2 px border `#2b4a5c`, 6 px radius, no drop shadows over text. A plain dark backing sits behind any texture; texture opacity is ≤ 0.25 behind controls.

---

## 5. Scenes on the 3D stage

For each scene, deliver:
- the scene builder (pure function → scene descriptor);
- a camera framing for each breakpoint;
- a **focus-link map**: which 3D object highlights for which card id;
- a reduced-motion final frame;
- a static fallback image (PNG, generated by your renderer, ≥ 1600 px wide).

**The focus link is the core idea.** When the scanner highlights a card, the matching 3D object gets an **outline ring plus a floating label chip** (DOM, on a dark backing), and the camera may ease ≤ 15° towards it (instant in reduced motion). That is how the 3D earns its place: it shows the player *what the card means*.

| Scene | What is on stage | Focus links (card id → 3D object) |
|---|---|---|
| **Title** | The Wayfarer drifting past a dead relay; slow star motion (static in reduced motion) | none |
| **Bridge** | A cut-away 3D model of the Wayfarer: 8 rooms (bridge, reactor, weapons, shields, engines, life support, medbay, cargo), crew figures at their stations, damaged rooms smoking (static smoke in reduced motion), hazards shown with icons | `br-nav` → bridge console; `br-ship` → reactor; `br-crew` → crew figures; `br-dock` → airlock; inside the Ship screen, each room's card → that room |
| **Navigation** | A 3D star chart of the sector from the game's chart data (the `navigation.mjs` contract in `docs/presentation3d/NAVIGATION_INTEGRATION.md`): nodes, visited path, known names only | **Each route card → that route line glows and its destination node pulses** (≤ 1 pulse per second). Unavailable routes are dashed with an ✕ icon. |
| **Jump** (after a confirmed jump) | A 2.4 s jump transition (the `sampleJump` contract), skippable, static in reduced motion | none (non-interactive; the next screen's deck is already live, so the player never waits) |
| **Encounter** | A narrative set for the encounter id (`encounterStages`, `docs/presentation3d/NARRATIVE_INTEGRATION.md`); present conscious crew only | Choice cards may link to set objects only where the content names one; otherwise none |
| **Dock** | A station berth with the Wayfarer docked | Fuel, supplies, parts and hull cards → the matching cargo crates or the hull plating; Hire → the crew figure at the airlock |
| **Combat** | Both ships side by side (the Wayfarer left, enemy right), shields as translucent domes, **enemy intent as a 3D telegraph**: a red targeting beam to the named room on the Wayfarer, plus the intent text in C with an icon | `c-attack`/`c-fire` and their target cards → the targeted enemy hull or system (outlined); `c-defend` (Brace/Evade) → the Wayfarer's shield dome; `c-repair` items → that Wayfarer room; `c-hazard` → the burning or breached room; `c-retreat` → the Wayfarer's engines; `c-commit` → both ships (wide framing) |
| **Combat resolution** | Replay of the committed round from structured events (`docs/presentation3d/COMBAT_INTEGRATION.md`); a Skip card is always present; the report goes to D | none |
| **Crew** | A crew lineup: up to 12 stylised figures, the focused crew member steps forward | Each crew card → that crew figure |
| **Debrief / ending** | An ending tableau per ending variant (restore / isolate / destroy), static camera | none |

**Text on stage.** 3D label chips are DOM elements positioned over the canvas, ≥ 18 px, on a dark backing, and duplicated in the card text. **No text is baked into textures or geometry.**

---

## 6. Visual language

- **Mood:** a worn salvage freighter in a dead network. Teal instrument light, amber command light, red only for danger. Stylised low-poly / voxel, consistent with the 3D15 renderer: flat-shaded, with emissive accents and no PBR.
- **Palette** (hex; contrast measured on panel `#0b141c`):

  | Role | Colour | Contrast on panel |
  |---|---|---|
  | Body text | `#e8eef2` | ≥ 14:1 |
  | Secondary text | `#a9bccb` | ≥ 7:1 |
  | Focus fill | `#f2b84b`, with text `#111` on it | ≥ 9:1 |
  | Focus outline | `#ffd166`, 6 px | |
  | Instrument teal | `#5fd4c8` | |
  | Danger | `#ff6b5b`, always with an icon | |
  | Good | `#7ad97a`, always with an icon | |
  | Disabled text | `#7f8f9a`, hatched | |

- **Type:** system fonts only. Bahnschrift (UI) with fallback `system-ui`; Cascadia Mono for numbers and logs. Line height 1.4. Card labels are 1.25× base, bold.
- **Icons:** a single consistent set (supplied as SVG with explicit `width`/`height`) for hull, shield, oxygen, fuel, supplies, scrap, parts, crew, danger, locked, group, back, pause, help.

---

## 7. Performance and robustness (MUST)

1. **Graphics quality setting:** Auto / High / Standard / Low. Low means no post-processing, ≤ 30 fps, simplified geometry, and must run on a 2018 laptop's integrated GPU.
2. **Frame cap of 30 fps** while nothing animates, and **0 fps (no render loop)** when the scene is static and the tab is hidden.
3. **Fallback chain:** WebGL2 → WebGL1 → your software/canvas renderer → **a static PNG plus text**. The game must be fully playable on the last step.
4. Handle **WebGL context loss and restore** without losing game state or the scan position.
5. **Dispose** geometry, materials and listeners on scene change. No leaks across a 3-sector campaign (verify heap is stable over 100 scene changes).
6. Three.js is bundled locally (npm `three`), not loaded from a CDN.
7. The visual seed is separate from the gameplay RNG. **Never read or write game state.** You receive plain descriptors.

---

## 8. What to deliver

1. **Mock-ups** (PNG, rendered from your actual renderer and not painted) for every scene in §5. For each scene, five variants:
   - Wide at 1920×1080;
   - Medium at 1280×800;
   - Narrow at 390×844;
   - Large text (32 px) at 1280×800;
   - High contrast at 1280×800.

   **Show a focused card and its focus link in every mock-up**, plus one combat mock-up in the brake-paused state and one with the status host showing `Parked`.
2. **`src/presentation3d/`** modules, updated or added, plain ES modules with `.d.mts` types:
   - `createStage(canvas, THREE, {quality, reducedMotion, highContrast})` → `{ setScene(descriptor), setFocus(cardId | null), setBreakpoint('wide'|'medium'|'narrow'), setQuality(q), setReducedMotion(b), setHighContrast(b), resize(w, h), renderStatic(): Promise<Blob>, dispose() }`;
   - one scene builder per row of §5, taking **only** plain data (as in the existing contracts) and returning a descriptor that includes `focusTargets: Record<cardId, {object, label}>`.
3. **`docs/presentation3d/UI3D-01_LAYOUT.md`:** the layout spec as exact CSS-ready numbers (sizes, paddings, breakpoints in em, z-order, colours). This must be a spec, not a stylesheet for an alternate DOM.
4. **A state matrix** (Markdown table): for each card state (normal, focused, brake-paused, disabled, danger, group, back-stop row), its appearance in normal and high-contrast modes.
5. **Tests:** the same node-suite style as 3D15. Cover determinism, non-mutation, `setFocus` for every focus target, the reduced-motion final frame equal to the end frame, the static fallback, and disposal.
6. A **handover README** that lists what was verified and what was **not**: GPU, physical switches, screen readers. **Do not claim anything you did not test.**

---

## 9. Do NOT (the usual failures, listed so they don't happen)

1. **Do not build a command deck, scanner, menu or key handler.** The 3D15 demo's command deck and scanner are **demo only**. The game's own scanner and DOM cards are the controls. You design how the cards *look*, as a spec.
2. **Do not add buttons, hotspots or clickable meshes to the canvas.** No raycasting for actions.
3. **Do not change, shorten, paraphrase or invent game text.** Labels, descriptions and story text come from the game at runtime. In mock-ups, use the real strings from the current build (the screenshots above) or obvious placeholders like `[route label]`.
4. **Do not invent mechanics:** no new resources, stats, enemy names, rooms, factions or endings. The 8 rooms, the 3 factions, the crew roster and the enemies are fixed (see `content/dead-signal/*.json`).
5. **Do not bake text into textures,** and do not put text directly on the 3D scene.
6. **Do not add timers, auto-advance, idle animations that imply urgency, or sounds.** Audio is a separate pack (ART08) and is owned by the game.
7. **Do not use colour alone** for any state, and **do not use red/green as the only difference** between anything.
8. **Do not exceed 6 cards** in a mock-up deck, and do not show a deck that needs scrolling at the Wide or Medium breakpoints.
9. **Do not claim** physical switch testing, screen-reader testing, GPU testing or performance numbers you did not measure.
10. **Do not modify files outside `src/presentation3d/`, `docs/presentation3d/` and new mock-up folders.** Do not touch the engine, saves, content packs or another pack's art.
11. **Do not use external CDNs, web fonts or remote assets.**

---

## 10. What Claude does in the game (for your information; design for it)

- **Input contract to Benny's spec:**
  - act on release;
  - a silent blank -1 park step on every root loop;
  - Parking (off / when chosen / auto after 1–3 loops), with every new menu opening parked when parking is on;
  - Space brake (freeze on keydown, dotted outline, resume after a full interval);
  - wait for speech (label end + one interval, capped at 10 s);
  - scan speeds 1–5 s;
  - sensitivity 50/100/200/300 ms as a cooldown, not a minimum hold;
  - held Space scans backwards;
  - **defaults: two switches, 2 s, speech on.**
- **Settings in Benny's canonical order:** Text to Speech, Voice, game options, Auto Scan ("On: One Switch" / "Off: Two Switches"), Scan Speed, Sound Effects, Reset Progress (two-step), Back. They are reachable from the main menu **and** the pause menu.
- **Pause menu:** Continue, **I Need Help** (speaks "I need help, please!" twice, even with speech off), Settings, Journal/Log, Save and Main Menu, Exit. Pause is **last** in every play scan.
- **The DOM command deck, HUD, context panel and transcript** are built from your layout spec, and the deck tells your stage `setFocus(cardId)`.
- **Wiring:** structured combat events for the replay, the navigation chart adapter and the narrative stage mappings.

---

## 11. Acceptance checklist (we will run all of these)

- [ ] Every mock-up shows ≤ 6 cards; a focused card with a fill, ≥ 6 px outline, ▶ and underline; and its 3D focus link.
- [ ] No text over the 3D without a ≥ 85% backing; body text ≥ 7:1.
- [ ] Wide, Medium, Narrow, 32 px text and high contrast are provided for every scene. No horizontal scroll. Only the card list scrolls, and only at Narrow.
- [ ] Reduced motion equals the final frame for every camera move; nothing flashes more than 3 per second; no camera shake by default.
- [ ] `setFocus` works for every id in every `focusTargets` map, and `setFocus(null)` clears it (the park step).
- [ ] Context loss and restore, the static fallback and dispose are all tested. Heap is stable over 100 scene changes.
- [ ] No canvas input listeners, no `tabindex`, no `speechSynthesis`, no audio, no CDN.
- [ ] No game text altered; no new mechanics, names or rooms.
- [ ] The handover README states exactly what was and was not verified.
