# Narrative integration audit

Original Gemini documents are preserved unchanged. The manifest describes the intended full pack, not the installed demo inventory.

| Section | Manifest records / beats | Installed records / beats | Status |
|---|---:|---:|---|
| N01 | 7 / 14 | Not supplied in this archive | Missing source JSON |
| N02 | 69 / 78 | Not supplied in this archive | Missing source JSON |
| N03 | 144 / 144 | Not supplied in this archive | Missing source JSON |
| N04 | 12 / 48 | Not supplied in this archive | Missing source JSON |
| N05 | 42 / 42 | 42 / 42 | Match |
| N06 | 23 / 31 | 24 / 33 | Mismatch |
| N07 | 56 / 66 | 56 / 61 | Mismatch |
| N08 | 33 / 33 | 33 / 33 | Match |

Manifest declared totals: 427 records / 538 beats.
Manifest row sums: 386 records / 456 beats.
Installed JSON totals: 155 records / 169 beats; unique record IDs verified.

N01–N04 source JSON is absent from this archive; existing demo scenes are not evidence of full pack integration. The script index cannot reconstruct all missing records.

Gameplay verification outstanding: quest IDs, clue IDs, faction speaker IDs, sector gating, crew availability and event/ending dispatch. No gameplay repository inspection or changes were performed. Original manifest paths describe intended gameplay placement; installed preview JSON uses content/narrative01/Nxx.json.

Documentation-only update: no renderer or demo code changes. Prior browser test evidence is retained, not rerun.
