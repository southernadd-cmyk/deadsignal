# DS10-1 — fixed-screen, no-scroll accessibility contract

## Requirement
**No scrolling**: avoid the original stacked mobile layout and all nested scrolling text, menus and dialogs. Keyboard/switch players must never need a wheel, drag, swipe, scrollbar or an inaccessible pointer gesture to see essential information.

## Model
- One viewport height at desktop, tablet and phone sizes; no document-level or panel scrolling. Users move between screens, like a game.
- When a screen contains too much text, the browser fragments it at real line/page boundaries into horizontal columns. Only one page is visible. A global switch-scannable **Read mission / ship status** button opens a dedicated reading station with Next/Previous text page and Return to game actions. Page numbers are shown on the mission panel and spoken when pages change.
- The reading station temporarily replaces the command deck, instead of extending its six-choice action menu. The original Commit/Plan/Pause layout is unchanged, and returning restores the previously focused action.
- At a narrow/short viewport the major visual region is exclusive: the command deck is shown first for full-size keys; an explicit reading station provides the exterior 3D scene, mission text or full text ship status. The reading station has its own Return to game actions control. At tablet widths the 3D scene and actions stay together, while the text reader replaces the 3D scene when requested. The page can always return to the exterior scene through the same switch-scanned group.
- The compact phone header shows Hull/Shield/Oxygen, while the full resources/crew are shown in the **Read ship resources and condition** display. No hidden gameplay stats are lost.
- Confirmation and message dialogs are fixed-height with explicit Next/Previous page commands, and all dialog choices page if needed.
- Page count, display mode and column offsets are transient UI state; game state, RNG, saves, turn progression, announcements and scanning cadence remain authoritative.

## Accessibility boundaries
- No mandatory mouse, drag, scroll or camera gesture.
- The original MAX_SCAN_GROUP cap (6) and existing grouped menus remain in place. A single global reading control is added to the scanner's utility strip.
- Text-size setting (18/22/26 px), high contrast, reduced motion, graphics disabled and software fallback are retained.
- Content must not silently disappear. Complex tables and exceptionally long unbreakable content must be checked against browser screenshots and tested in addition to automated geometry assertions.
- Browser tests emulate switches by keyboard. Real switch hardware and low-vision user assessment still require a human check.

## Tests
- tests/e2e/ds10-no-scroll.spec.ts validates no document/menu scrolling, reachable menu commands, mission text page navigation, ship-stat access and unaffected game state at four viewport/text sizes.
- Existing tests cover cold start, one-switch automatic scanning, two-switch combat actions, saving, restarting, and terminal outcomes.
- CI must pass before merging. Any clipping or lost content found in visual review blocks release even if geometry tests pass.

This milestone deliberately prioritises ease of access over trying to keep the entire 3D scene, lengthy descriptions and six big actions visible simultaneously on a narrow phone.
