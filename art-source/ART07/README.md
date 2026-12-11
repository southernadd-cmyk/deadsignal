# DEAD SIGNAL — ART07

Extract at repository root. All paths are new.

- `public/assets/branding/title_background.png`: clean 1600×900 backdrop, no baked-in text or buttons.
- `logo.png`: transparent logo for dark backgrounds; `logo_light_background.png`: alternate for light backgrounds.
- `itch_cover.png` (630×500), `itch_banner.png` (1920×620), `app_icon.png` (512×512), `key_art.png` (1600×900): promotional graphics.
- `title-layout-preview.png` and `branding-concept.png`: reference only, never use as interactive UI.

## Integration
Use the real ActionRegistry/ScanController for all menu actions, including first launch and settings. Use live text labels and strong visible focus with text/speech feedback. The background is decorative (empty alt); the logo has alt="Dead Signal" if not redundant with a visible heading. In narrow or large-text layouts use a solid dark panel behind controls; never crop controls or require scrolling through decorative artwork. Do not require motion, sound or pointer input. Keep the reduced-motion mode static. Continue must be disabled or clearly explained when no valid save exists. Match the actual menu names in the build spec.

The promotional ship is an artistic depiction, not an exact reconstruction of the ART01 sprite. The title composition and logo are proposed branding. No repository upload or in-game verification has been performed.
