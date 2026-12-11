# DEAD SIGNAL — ART03: Ship interiors

Copy the contents of `assets/` into `public/assets/`, preserving filenames. Eight room IDs match the build plan exactly. Keep ART01 exterior sprites unchanged.

- `rooms/*.png`: 128 × 128 opaque room images.
- `ships/wayfarer_cutaway_base.png`: 768 × 384 transparent hull, bow right.
- `ships/wayfarer_cutaway.png`: 768 × 384 transparent ready-composited visual.
- `ships/wayfarer_cutaway_layout.json`: exact pixel and normalized bounds for all eight rooms. Use the same aspect ratio for overlay alignment.

Render either the composite, or the base plus room tiles at the supplied positions. Overlay integrity, allocated power, crew assignments, focus, fire and breach dynamically. Do not bake game state into images. Render crew names, system names, health and hazard state in semantic HTML; the diagram is supplementary and never the only route to a room. Keep current accessibility scan ordering; no coordinate selection or adjacency constraints are introduced. Status anchors are proposed and can be adjusted to avoid covering artwork. Use a text label for hazards, not colour alone.

The layout is a proposed visual arrangement, not an architectural constraint or a gameplay change. Source sheet is original AI-generated art, cropped/resized; cutaway composed programmatically. The previews and manifest stay outside public/assets. No game integration or physical switch testing has been done for this pack.
