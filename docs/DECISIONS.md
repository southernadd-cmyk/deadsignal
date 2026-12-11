# Implementation decisions

Places where the implementation interprets or departs from the build plan. Each one gives its reason.

## Access layer

- **Mode-change safety revert (30 s).** Switching to two-switch mode opens a check dialog that runs in the *new* mode, with "Keep two-switch mode" already focused. If nothing is selected within 30 seconds, the game returns to one-switch mode. This is the only timer in the game. It never affects game state, and it exists so a player with a single switch (for example, Space) can't get stranded in a mode where that switch only moves focus.
- **Adding keys, not replacing them.** "Add a key" captures the next key pressed and adds it to the binding. Existing keys keep working, so a mistaken capture can't lock anyone out. "Reset keys" restores the defaults (with confirmation, Cancel first). A key can't be bound to both Next and Select.
- **Pause scanning is a global control.** In one-switch mode a "Pause scanning" stop follows the current list in every scan cycle. It isn't part of any action group, so it doesn't count toward the 6-item group cap. Otherwise every 6-item list would page, and Back would hide behind "More…".
- **Groups everywhere.** All screens use one menu tree. A level shows at most 6 stops, including Back and More. Longer lists page automatically. Pointer users use the same lists, so every input mode reaches the same actions.
- **Optional keys.** Arrow keys move focus and Escape closes dialogs or goes back. These are conveniences only and are never required.
- **Speech default off.** Speech is opt-in on the first-launch screen and in Settings, so nothing plays before the player asks for it. Where the browser has no speech, the option is disabled and says so.
- **Sound effects.** Short synthesised blips (no audio files) for focus moves and selection, so the volume control actually does something. Nothing plays until a key or switch has been pressed.
