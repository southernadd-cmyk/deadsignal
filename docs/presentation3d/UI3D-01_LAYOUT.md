# UI3D-01 — layout and integration specification

Stage A • 2026-12-13 • presentation-only handover to Claude

Source: owner-approved UI_3D_DESIGN_BRIEF.md, 2026-12-13; Benny's Hub ACCESSIBILITY.md. This document describes the existing game's future DOM, not a second UI implementation. The game owns all controls, speech, scan state, reducer and persistence. The renderer accepts plain descriptors and card IDs only.

## 1. Stage and safe areas

Use a fixed 100% width × 100dvh game root, isolation:isolate, box-sizing:border-box. No page scrolling. Set root container-type:inline-size and inherit the player's chosen font size (18/22/26/32px). Use em container queries, not rem media queries. All measurements below include borders. Canvas fills the root, z-index 0, pointer-events:none, aria-hidden=true; no tabindex or input listeners.

| Layer | Wide (≥70em) | Medium (50–<70em) | Narrow (<50em) | z |
|---|---|---|---|---:|
| HUD A | top 0, width 100%, height 7% (minimum 64px) | same | two rows, height auto, min 2×44px | 20 |
| Stage B | full viewport; safe area below A, above E, left of D if open | same, D strip only | unobstructed top 40% of remaining play area after HUD | 0 |
| Context C | top-left of safe area, 16px inset, max width 42% root, 3 lines + heading | max 58% root | below B, full width, no overlay | 30 |
| Transcript D | expanded: right 24% of root width; collapsed: last event strip above E | strip; expanded full-screen overlay | strip; expanded full-screen overlay | 40 |
| Deck E | bottom 0, width 100%, 22% height; 16px inset/gaps; min 96px cards | same | vertical full-width list, min 64px cards, gap 16px, list alone scrolls | 50 |
| Confirmation | centered above all, solid backing, Cancel first | same | full-width inset 16px | 100 |

At 1920×1080 the nominal HUD is 76px, deck 238px, expanded transcript 461px wide, safe stage 1459×766px before context and gutters. When transcript is collapsed, stage uses full width except context. Reserve actual measured rectangles, not just nominal percentages. Set camera viewport from the free rectangle in normalized canvas coordinates; recalculate on resize, text size, transcript open/close, and HUD row changes. Canvas framing never changes the gameplay state.

At 1280×800 with 18px text the container is 71.1em (Wide), despite the brief naming this the Medium mock-up. Capture the requested 1280×800 and explicitly select Medium for that showcase; additionally test automatic reflow at 22px (58.2em). At 32px the 1280×800 container is 40em (Narrow). The 390×844 at 18px is 21.7em (Narrow). This reconciles the requested fixture names without silently changing breakpoints.

### Space budget

Wide/Medium: grid deck columns repeat(n,minmax(0,1fr)), n≤6, gap 16px. Deck padding 16px, card min-height 96px desktop / 64px tablet, detail line min-height 1.4em, card label line-height 1.2, detail 1.4. At 1280×720 the nominal deck is 158px: use one 96px card row, 32px vertical padding and 30px detail line at 22px. If longer descriptions cannot fit, wrap into a deliberately switch-readable Read/Log page; do not shrink type or hide the remaining information. Card row must remain non-scrolling. At Narrow, allocate a nonnegative list region using minmax(0,1fr), scroll only that list, scroll focused card into view with nearest alignment and instant behavior when reduced motion is enabled. HUD/context/transcript strip remain fixed, with a dedicated full-screen paginated text reader available through the existing Log/Read action. No horizontal scroll at any breakpoint. Do not require wheel, gestures or pointer. If physical height cannot hold all fixed content, prioritize the 64px targets and reachable text, reduce presentation space rather than text size. Validate actual geometry before integration.

## 2. Visual tokens

| Token | Value |
|---|---|
| Panel | rgba(6,12,18,0.88), plain opaque #0b141c beneath optional texture |
| Border | 2px #2b4a5c, radius 6px |
| Body | #e8eef2 |
| Secondary | #a9bccb |
| Focus | #f2b84b fill, #111 text, 6px #ffd166 outline |
| Teal | #5fd4c8 |
| Danger | #ff6b5b plus triangle and Risky/LOW text |
| Good | #7ad97a plus icon/text |
| Disabled | #7f8f9a hatch/dash; readable reason in detail line |
| High contrast | #000 backing, #fff text, #ffff00 6px focus outline, no textures/glow |
| Typography | Bahnschrift, system-ui; numbers Cascadia Mono, monospace; body 1.4 line height; card label 1.25× base bold |
| Gutter | 16px card gaps, 16px stage inset; 6px outline inside reserved focus gutter |
| Scene chips | ≥18px, dark ≥85% opaque backing, noninteractive, duplicated in existing DOM text |

Measure text contrast against the composited backing, not against the nominal translucent token alone. Normal body ≥7:1, large ≥4.5:1. Disabled reason remains readable in detail line; hatch/dash marks inactive state independently of color. High contrast disabled remains white text on black with dashed border. High contrast scene materials flat/unlit.

## 3. Card state matrix

| State | Normal | High contrast |
|---|---|---|
| Normal | dark glass, number and bold label, solid border | black, white label/border |
| Focused | amber fill, dark text, 6px solid outline, ▶, underline | black/white, yellow 6px solid outline, ▶, underline |
| Focused + brake | same fill, 6px dotted outline, ▶, underline; status host Paused | yellow dotted 6px outline, ▶, underline |
| Disabled | dashed/hatched, dim fill, visible reason in detail line, no scan | dashed white border, white reason, no scan |
| Danger | red border, warning triangle, Risky; focus treatment takes precedence without removing warning | white triangle and Risky; focus treatment preserved |
| Group | chevron + more, number and label; normal focus rules | white chevron + more |
| Back stop | no filled card; dashed outline around whole row, spoken Back, no visible Back button | white dashed row outline |
| Parked | no focus, no 3D link; status host Parked | same with white text |

The scan-status host shows only Parked or Paused (plus icon). Disabled cards stay in layout and are skipped. Pause last in play scan. At most six cards. Cancel first in confirmation, focus trapped. The spec does not create a scan manager. The owner-approved brief §2.2 is authoritative for timing and blank step. For pointer/switch-control access to the Back stop, the game integration must provide a tappable equivalent without adding a visible Back card, e.g. the row boundary as a native DOM control with an accessible name; Claude must verify that it is not nested inside other buttons.

## 4. Scene adapters and camera intent

| Scene | Wide safe framing | Medium | Narrow | Focus linkage |
|---|---|---|---|---|
| Title | relay and Wayfarer, broad profile | ship-centered | portrait-safe ship/relay grouping | none (no link invented) |
| Bridge | eight-room cutaway, full hull | closer cutaway | portrait-safe angled view | br-nav console, br-ship reactor, br-crew figures, br-dock airlock; actual room card IDs supplied by game |
| Navigation | complete known sector chart | chart fits safe area | portrait-safe chart | offered route card → exact route and destination, no hidden discoveries |
| Jump | existing 2.4s sampleJump | reframe | reframe | none |
| Encounter | known set + present conscious crew | tighter set | centered crew/set | only named supplied object links |
| Dock | berth and freighter | cargo grouping | berth/airlock framing | actual fuel/supplies/parts/hull/hire IDs → supplied target |
| Combat | both ships, enemy intent named room | both ships | both ships, compact framing | attack/fire/target, defend, repair, hazard, retreat, commit per brief §5 |
| Resolution | structured replay | both ships | both ships | none; Skip remains game control |
| Crew | supplied lineup (≤12) | staggered lineup | portrait-safe lineup | actual crew card → supplied figure |
| Debrief | canonical ending tableau | fit tableau | fit tableau | none |

The actual framing coordinates will be measured against scene geometry in stages C–G, not invented here. Existing navigation.mjs / combat-replay.mjs / narrative.mjs contracts are reused. Labels and descriptions come from the game unchanged. No focus link invented for noninteractive scenes: acceptance mock-ups show a focused game card where one exists and no link when §5 explicitly says none. This exception resolves §8's general “focus link in every mock-up” requirement with §5.

## 5. Stage API contract (next implementation)

`createStage(canvas, THREE, {quality, reducedMotion, highContrast})` returns setScene, setFocus, setBreakpoint, setQuality, setReducedMotion, setHighContrast, resize, renderStatic, dispose exactly as brief §8. Keep an internal renderer-only snapshot; no game imports. Focus target map is plain data: Record<cardId,{object,label}>. Unknown/null focus clears link; no input handlers, speech or audio. Draw outline ring plus DOM label chip (host owned by game; renderer exposes projected location as presentation metadata). Highlight immediately; optional ease ≤400ms and ≤15°. Reduced motion shows final frame, static stars/glows. No camera shake by default. Existing createManagedRenderer handles fallback; assess restoration and PNG export in B. Backend chain WebGL2→WebGL1→software→static PNG+text. Local npm Three only. Auto/High/Standard/Low, Low no postprocess and ≤30fps. Hidden static scene zero frames. Dispose all resources/listeners; verify 100 transitions. No claims about GPU/physical switches without measurements.

## 6. Verification gates and handover

A (this document) is design specification only. B lifecycle and tests; C–G scene builders; H 50 requested scene variants plus two combat states, and 10 separate ≥1600px static fallbacks; I measured verification and handover. Mock-up deck is noninteractive fixture markup only, not a competing runtime scanner or menu. Tests live inside src/presentation3d or docs/presentation3d per brief file-scope restriction; no engine changes. No screenshots, runtime implementation, GPU tests, physical switches, screen readers or heap measurements have been produced at A. Do not interpret this as accessibility certification.

Explicit integration blockers: actual DOM/scan ownership and settings are Claude's responsibility; static fallback and context restoration need implementation; camera safe areas and contrast require measured rendering. The narrow list-scrolling exception follows the new approved brief, not the older absolute no-scroll rule.
