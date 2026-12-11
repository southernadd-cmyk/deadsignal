# DEAD SIGNAL — ART02: Crew portraits

12 original AI-generated pixel-art-style portraits, cropped and reduced to individual 128×128 RGB PNGs.

## Integration
Merge the contents of `assets/portraits/` into `public/assets/portraits/` (do not replace other packs). `asset-manifest.json` is a pack-specific manifest, not a replacement for ART01. `proposed-roster.json` maps art to characters; the first three are authoritative names from the build plan, nine recruits are proposed. Do not overwrite existing game data or change starting skills. Use portrait paths exactly as supplied, respecting case.

Render with `object-fit: contain`, nearest-neighbour scaling at integer sizes if possible. Use a separate visible name and role and semantic status labels. No health, fatigue or selection state should be communicated by the image alone. Use a fallback silhouette if missing.

Portraits have opaque dark backgrounds. The source sheet is included for future edits. All images are locally generated for the project; no borrowed franchise art. No in-game integration or physical switch testing has been performed in this batch.
