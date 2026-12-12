# DEAD SIGNAL 3D15
Cumulative 3D14 plus directional back/rim light, hemispheric ambient light and bounded surface shading. Shared GLSL for Three.js/WebGL2 and equivalent Canvas shading; full emissive colors preserved. Existing material palettes retained; no PBR or dynamic shadows. No gameplay integration.
Open DEAD_SIGNAL_3D_DEMO.html in a browser. Rebuild with python demo/build_offline.py.
Validation: 14/14 Node suites passed, 96 lighting samples; ambient, audio, mock voice and legacy browser checks passed. Legacy browser test initially failed on both 3D14 and 3D15 because it assumed one scan step reaches Next despite the added audio control; corrected test traverses the actual scan order. Logs in tests/3d15-logs. Browser report backend label is inherited and not independently verified by that script. Actual GPU, Three.js runtime, physical switches and audible quality unverified. No GitHub CI or merge.

## N05/N06 narrative integration
Original JSON in content/narrative01; regenerate with `python demo/import_narrative.py` then `python demo/build_offline.py`. The new 66 records are appended after the existing demo scenes; use `?scene=n05` or `?scene=n06` on the HTML URL to jump directly to either pack. Demo crew availability is simulated; gameplay must enforce guards, trigger eligibility and repeat policy. Stage mappings reuse existing sets; external faction speakers are represented by communications text rather than new character models. All 15 Node suites passed; all 75 new beats tested in software Chromium with injected HTML and reduced motion. No GPU, physical switch or CI verification.

## N07–N08 cumulative update
155 imported records, 169 beats across N05–N08. Use ?scene=n07 or ?scene=n08 for direct preview. N07 ending IDs and consciousness guards are retained, not evaluated by the demo; N08 triggers are previewed manually, not fired by gameplay. Existing procedural sets are reused, not bespoke ending animations. Original JSON is in content/narrative01. Regenerate with python demo/import_narrative.py and python demo/build_offline.py. All 15 JavaScript suites and all 155 browser record previews passed (Chromium software fallback, reduced motion, injected HTML). No GPU, physical switch or live gameplay validation in this update. Logs in tests/n08-logs.

## Narrative handover documentation
Original Gemini README, SCRIPT, CANON_CHECK and manifest plus actual inventory audit: `docs/narrative01/`. See `INTEGRATION_AUDIT.md` for missing source sections and unresolved runtime identifiers. Documentation-only update.
