# DS10-2: a no-scroll cockpit designed for its contents

## Problem with DS10-1
Locking CSS overflow and moving a hidden text column with scrollLeft did not meet the accessibility requirement. It could conceal a later line, a disabled reason, or ship status and still pass tests that looked only for the absence of a scrollbar.

## New view composition
- Desktop (wide): ship status is persistent; the 3D stage and mission report share the central area, with the six-key command deck beneath. The mission report is paged with discrete, addressable DOM sheets.
- Tablets and phones: keep the 3D stage and the six real choice keys together. **Read mission / status** uses the existing switch scanner to open the mission, ship status or stage as a separate area; the command deck becomes the reading controls until Return to game actions.
- The top survival gauges remain legible. At narrow widths the full resource inventory is a deliberate dedicated status view, not a partially hidden header.
- Very short/landscape viewports may use action-only mode to guarantee readable 48px controls. The same reading control accesses the scene and reports.

## Actual semantic pages
- `src/ui/layout-pages.ts` creates real DOM pages. A whole paragraph/list/section is kept together when it fits. Oversized elements are split recursively into child sections, rows and text segments, retaining original markup and all text.
- Each page is the only rendered narrative element in the panel. Its page count is exposed, and the switch scanner offers Next/Previous. There is no scrollLeft or horizontal translation of a larger, clipped document.
- Modal dialogue uses the same content-based pages. Dialog buttons themselves use the existing six-choice menu pagination.
- Visual and semantic text are still always linked to the same original `ScreenView.body`; no gameplay state, RNG, save, or timers are changed.

## Verification
- The DS10-2 browser suite adds a long real-combat last-round report with 42 numbered entries and a final sentinel. It visits each page in Chromium at 1440×900, 1024×768, 390×844 and 360×740 with 26px text, requiring *all* entries and the final sentinel to be reachable.
- Existing tests continue to check switch play, no document or menu scroll, two-switch Combat Commit, graphics-off mode, high contrast, 48px touch/switch targets, and saved state isolation.
- Visual screenshot inspection and physical one/two-switch playthroughs remain necessary. Fixed pages must not shrink essential text or suppress warning messages to make the fit pass.
