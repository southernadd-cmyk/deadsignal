# UI3D-01H — actual-render capture harness

From repo root: npm ci; npx playwright install chromium; node docs/presentation3d/mockups/capture.mjs

The harness uses the actual stage API and existing local WebGL2/software backends. Three.js is not injected because it is not in the current npm manifest. Fixture command labels are visibly bracketed placeholders, not proposed game text. The debrief uses the canonical campaign variant. No scanner, live UI or gameplay changes. Capture matrix: ten scenes × five viewport/accessibility configurations plus combat brake and park. Fallback exports use the actual software renderer and check PNG width. Manifest records backend, focus, viewport and overflow. Output is a local directory, not committed binary assets.

This is capture infrastructure only. No generated images or visual acceptance are claimed by this PR. Run the capture command and review all images before closing H. Actual game DOM integration, physical switch checks and full accessibility validation remain separate. The mockup layout is deliberately noninteractive. The 1280×800 medium fixture is forced to medium as documented in A.
