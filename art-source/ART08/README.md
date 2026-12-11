# DEAD SIGNAL — ART08 / Audio

Repository-ready: extract at repository root. All runtime audio lives under `public/assets/audio/`; the manifest is `public/assets/audio/art08-manifest.json`. Source generator stays under `art-source/ART08/`. No game code, existing manifests, or configuration files are replaced.

## Audio direction
Original procedural synthesis, with no third-party recordings, music or samples. Four stereo musical loops: Dead Signal Theme (title, 48s), Silent Lanes (exploration, 60s), Hostile Contact (combat, 34.286s), Beyond the Relay (mystery/story, 64s). Three 12s stereo ambience loops and 22 mono WAV effects, including five menu cues. Loops have Ogg Vorbis primary files and MP3 fallback for browsers without Vorbis. All 44.1 kHz. The music has modest peak levels before mixing; apply master gain/limiting to combined buses to prevent clipping. Loop composition uses wrapped note tails and circular delay; use decoded buffers where possible for continuous looping. MP3 fallback may have a browser-dependent gap.

## Integration for Claude
- Map stable event IDs using the manifest; paths are relative to the public directory. Resolve using the app's base URL (including GitHub Pages subpath), not a domain-root absolute URL.
- Unlock/resume Web Audio only from a trusted user input. Audio must never be necessary for onboarding or any action. Missing audio or a failed decode must not block game startup or turn resolution.
- Use a dedicated audio manager with independent persistent music, ambience, SFX, UI and TTS controls/mutes. Include accessible master mute. Suggested music 35%, ambience 20%, SFX 55%, UI 45%; all settings adjustable. Allow music and ambience to be disabled entirely. Focus sound off initially; opt in.
- Crossfade music on scene change (roughly 0.6–1.5s); reuse current loop instead of restarting on each render, focus change or turn. Never start two music tracks permanently. Suspend ambience when appropriate. Use a short gain ramp on stop/start; do not make UI wait for audio.
- Prefer Ogg via canPlayType/decode capability; retry MP3 if the primary fails. Decode only as required, release unused buffers on low-memory devices. Loop via decoded AudioBufferSourceNode or native loop, respecting actual decoded duration.
- Duck music and ambience when TTS speaks (e.g. 12 dB) and restore smoothly after speech ends/cancels/errors. Suppress optional focus cue during spoken focus labels if distracting; no mandatory beep per scan. Speech remains intelligible. Do not delay or hold switch scanning for SFX.
- Play effects on committed domain events only, not on rendering or loading a save. E.g. `pulse_laser` on actual shot, `shield_hit` on absorbed damage, `hull_impact` on hull damage, `repair` on completed repair, `turn_commit` on committed turn. Use `fire_alert` and `low_oxygen` once per state transition; no continuous alarm. Do not play several duplicate effects in one turn. Use text and spoken descriptions for all tactical state and consequences. No gameplay timing or difficulty depends on audio.
- `focus`, `select`, `back`, `unavailable`, `turn_commit` are UI cues; do not trigger on page rerender. `radio_static` is texture, not an actual spoken transmission. Story content must be rendered as accessible text/TTS.

## Acceptance checks
1. Fresh browser: silent until user interaction; switch-only controls can mute and set all volume levels, with persistence through reload.
2. Verify Ogg and MP3 fallback on supported browser targets and GitHub Pages paths. Verify WAV cues. Verify both mute and TTS ducking, including speech cancellation and missing audio.
3. No repeated focus alerts while a menu is unchanged; no forced reaction to sound; no audio plays for a replayed save event. Verify music continues between turns but changes with the scene.
4. Verify loop boundaries by ear and balance with actual game TTS on speakers and headphones. Test physical switches separately.

## Source and validation
Run `python art-source/ART08/generate_audio.py` from the repository (requires numpy, scipy, soundfile and FFmpeg with Vorbis/MP3 encoders). This is a development-only generator; these dependencies are NOT necessary for the game. The included audio has been decoded and checked for expected sample counts, channel counts, finite PCM samples and absence of clipping. Actual listening, browser playback and in-game integration are still required; the tracks and volume values are initial creative proposals.
