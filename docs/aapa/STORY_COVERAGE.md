# STORY01 — Narrative coverage baseline

Scope: AAPA campaign, The Names We Carry. Static source audit; no browser playthrough or test execution. The register inventories every scene and choice, with source lines and player-facing dialogue. Exact normalized matches are not semantic coverage; unmatched lines may be paraphrased, omitted or implementation notes. Choice responses require manual review of previews, result logs and destination scenes.

## Findings

- 14 episodes, 62 scenes, 124 choices; 60 scenes have dialogue.
- 6668 script words versus 1830 dialogue words. This ratio is not a missing-story percentage because scripts contain implementation notes.
- Mission screen reads AAPA_DIALOGUE, not raw scripts; authored choice responses are not explicitly rendered there. Restore player-facing prose separately from adapter instructions.
- The opening omits Mara's conditional reaction. Prioritise conditional crew lines and choice-specific replies, then Other Self, Two Shores, Sealed Vault and Last Decision.
- AAPA is a preview mode; legacy modes do not use this episode graph.

## Episode inventory

| Episode | Scenes | Script words | Dialogue words |
|---|---:|---:|---:|
| A Name on the Wire (Call) | 2 | 229 | 110 |
| The Ferryman (Charon) | 4 | 428 | 138 |
| The Golden Chain (Prometheus) | 4 | 405 | 125 |
| Lotus (Lotus-eaters) | 4 | 316 | 144 |
| The False Gift (Trojan Horse) | 3 | 234 | 68 |
| The Labyrinth (Theseus) | 4 | 508 | 136 |
| The Other Self (Orpheus) | 4 | 494 | 90 |
| The Broken Chain (Fenrir) | 4 | 373 | 104 |
| The Sacred Mine (Hephaestus) | 3 | 297 | 86 |
| The Two Shores (Scylla and Charybdis) | 6 | 530 | 104 |
| The Sealed Vault (Pandora) | 8 | 1025 | 229 |
| The Sirens (Odyssey) | 3 | 294 | 62 |
| The Last Decision (Transformation) | 6 | 806 | 191 |
| The Names We Carry (Return) | 7 | 729 | 243 |

## Follow-up

STORY02: manually classify paraphrases and omissions, separate narrative prose from implementation notes, restore choice-specific responses with state guards. STORY03–09: bridge, crew, navigation, dock, engineering, journal, combat and endings. STORY10: verify reachability, save/reload, speech, switch navigation and fixed-screen layout. Never show raw adapter notes, imply uncommitted outcomes or add mandatory timed reading.

Machine-readable inventory: [story-coverage-register.json](story-coverage-register.json).
