# DEAD SIGNAL — ART04: Encounter locations

Extract this archive at the repository root. Six new opaque 640 × 360 PNG files live in `public/assets/events/`. Source and manifest live in `art-source/ART04/`. This pack adds files only; it does not modify the shared ART01 manifest or any game code.

| File | Intended scene |
|---|---|
| `derelict.png` | Salvage and derelict inspection |
| `rescue.png` | Distress calls and rescue decisions |
| `dock.png` | Merchant, refuelling and repair dock |
| `relay_interior.png` | Relay investigation and sector finale |
| `anomaly.png` | Unknown signal and anomaly investigation |
| `mining_outpost.png` | Optional industrial settlement and resource events |

The first five IDs implement the event painting types listed in the build plan. `mining_outpost` is an optional additional scene. `events/` is a proposed stable folder for encounter illustrations; map it to existing event IDs in game data, rather than changing authored outcomes to match filenames. Use the same image for multiple compatible events as needed. Images are decorative and must not replace spoken or written descriptions, choices, costs, risks or results. Display with `object-fit: contain` or a 16:9 aspect ratio; keep text and scan-focus indicators in separate high-contrast UI. Use local relative paths compatible with GitHub Pages. Missing artwork must not block play. No real-time input or animation required.

Original AI-generated concept art, split from the source sheet, center-cropped to 16:9 and resized without stretching. Source retains the original wider compositions. No existing game art is used. The images are visual proposals, not new lore or mechanics. In-game integration and physical switch testing remain unverified.
