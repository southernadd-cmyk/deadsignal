# DEAD SIGNAL — ART05: Narrative encounters

Extract at the repository root. Six new 640 × 360 opaque PNGs are under `public/assets/events/`; source sheet, preview and batch manifest are under `art-source/ART05/`. No shared manifest or game code is replaced.

These are optional story illustrations, not new authored game rules. Map the proposed IDs to compatible events. Preserve the wide composition with letterboxing, not stretching. Keep all interactive options, text, costs, consequences and scan focus separate from the artwork. Use relative asset URLs and the existing missing-art fallback. Do not require art to load before play.

**Continuity:** these illustrations depict recognisable starting crew. The manifest supplies proposed `required_crew_ids` and a generic ART04 `fallback_id`. Resolve those IDs against the real crew data; only display named-crew scenes if all depicted crew are alive, aboard and involved in the encounter. Otherwise use the listed generic scene (or existing labelled fallback). Do not imply the depicted event has occurred before the relevant decision. The injured patient is an unnamed character, not necessarily an existing recruit. The reactor fallback is a generic technical scene, not a literal reactor image; use `rooms/reactor.png` if a better contextual fit. The narrative text remains authoritative. No new resource costs or story facts are imposed by this art pack.

| ID | Suggested event | Generic fallback |
|---|---|---|
| `salvage_boarding` | Boarding the derelict | `derelict` |
| `medical_emergency` | Medical emergency | `rescue` |
| `faction_negotiation` | Faction negotiation | `dock` |
| `reactor_emergency` | Emergency reactor repair | `relay_interior` |
| `signal_evidence` | Recovered signal evidence | `anomaly` |
| `survivor_dilemma` | Survivor rescue dilemma | `rescue` |

Original AI-generated concept artwork, cropped from the supplied six-panel sheet and letterboxed to 16:9 without distortion. In-game integration and physical switch testing have not been performed.
