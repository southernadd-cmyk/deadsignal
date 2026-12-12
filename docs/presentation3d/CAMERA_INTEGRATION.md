# 3D09 — cinematic director integration

This cumulative prototype adds optional camera motion, not a new gameplay subsystem. There are 64 demo views, including three dedicated camera demonstrations. No repository changes are included.

## API

Import from `src/presentation3d/index.mjs`:

- `createCameraTrack(scene, shotId, speakerId?)` returns an explicit track of camera keyframes, duration (milliseconds), and human-readable label. Supported shot IDs: establish, flyby, console, signal, portrait, dock, departure. Portrait requires a present `cast:<speakerId>` mesh. Choose a track appropriate for the current stage; do not use prose classification as a gameplay trigger.
- `sampleCamera(track, elapsedMs, {reducedMotion})` returns `camera`, `progress`, `finished` and `label`. Reduced motion returns the final frame. Sampling does not mutate its input. The returned pose uses the same camera convention as existing renderers.
- `renderer.setCamera(pose, redraw=true)` sets a camera override and resets the manual orbit angle to zero. `setCamera(null)` restores the scene camera. `setScene()` clears the override. If updating transforms simultaneously, call `setCamera(pose, false)` then `setTransforms(transforms)` to perform one render. All three backends implement this interface; only the software backend was exercised here.
- `narrativeCameraTrack(scene)` maps the six known opening beats and other present named speakers to preview tracks. It is a sample mapping; production should provide explicit shot IDs with approved narrative beats. Never infer presence or quest eligibility from visual direction.
- `createCameraDemo({seed,shot})` and `sampleCameraDemo(scene,time,options)` provide demonstration flyby, dock and departure sequences. The berth is an illustrative standalone set, not an authoritative station layout. The ship's transform advances along its longitudinal axis, not a physics simulation.
- `sampleCombatCamera(scene,frame,{reducedMotion})` follows the existing sampled combat event. It maintains a broad view during fire/retreat, and gives gentle emphasis to the acting vessel for other events. It never changes the frame, damage or outcome. Camera motion returns to the base view at event boundaries. Reduced motion uses the base camera.

## Runtime and access

The demo opens with Gemini's original opening text. The static final framing of the current shot is shown immediately. An extra `Replay camera` command is visible only for cinematic beats; it is omitted from the scan cycle otherwise. Replay is explicitly initiated by the player. Re-selecting skips to the final frame. Dialogue still advances only with the existing Next dialogue action and can be restarted. The new flyby/dock/departure views use existing commands: Next frame and Play/Skip camera. No response deadlines, flashing transitions or auto-advancing text. Respect system reduced motion and the eventual game preference, including changes during playback. Stop/cancel RAF on scene changes and context loss, suspend on hidden tabs, and dispose on unmount. Production should integrate with existing switch controls rather than copy the demo's command deck wholesale.

Use `DEAD_SIGNAL_3D_DEMO.html` for opening and all 64 views, `DEAD_SIGNAL_CAMERA_DEMO.html` for direct access to the three dedicated demonstrations, or append `?scene=camera`/`?scene=dock` to the standalone file URL. Both HTML files are generated from identical modules; camera-specific entry point changes only the initial scene index.

## Verification and limits

`node tests/camera_check.mjs` checks 120 scene/seed cases (40 seeds × 3 demos), 2,520 demo frames, 550 opening/conversation frames, 366 combat camera frames, determinism, non-mutation, camera pose validity, reduced motion equality and geometric bounding-box clearance for dock approaches. `node tests/narrative_check.mjs` also passed after the new voxel face/uniform details. `python tests/camera_browser.py` passed against Chromium Canvas3D software fallback with no page errors. Tests are not evidence of physical switch hardware verification or Three.js/WebGL2 GPU execution. Historic 3D01–08 reports are retained as prior evidence, not represented as new passes. Existing browser tests have updated demo indices; the full legacy suite was not rerun in 3D09. Camera track visibility is visually checked for sampled previews, not exhaustively across all seeds and aspect ratios. Models remain stylised voxel figures with no lip sync. Docking is a scripted cinematic path, not a collision system; ship clearance is checked against this particular gantry, not arbitrary procedural stations. No synchronised sound or speech added.
