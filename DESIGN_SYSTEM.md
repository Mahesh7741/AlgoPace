# AlgoPace design system

## Product and audience

AlgoPace is a private DSA practice journal. Its visual language should make daily work feel calm, personal, and easy to return to without obscuring question status or progress.

## Core palette

| Token | Hex | Role |
| --- | --- | --- |
| Washi | `#F3EEE4` | Main canvas and paper surroundings |
| Paper | `#FFFDF7` | Notebook pages and reading surfaces |
| Sumi | `#34342E` | Primary text and strong rules |
| Matcha | `#667D63` | Primary actions, progress, and active navigation |
| Sakura | `#E5C5BA` | Review reminders and gentle emphasis |
| Yuzu | `#EED98C` | Daily-goal sticky note and positive highlights |

Supporting tints: pale mint `#DCE8E2`, pencil line `#D9D1C4`, and muted ink `#77746C`. Keep decorative colors low-saturation and reserve strong contrast for text and actions.

## Typography

- **Kalam**: handwritten display headings and occasional short annotations.
- **Nunito Sans**: navigation, controls, question text, and data.
- Use sentence case. Handwriting is an accent, not a substitute for readable body text. Fall back to system cursive and sans-serif fonts if web fonts are unavailable.

## Layout concept

Keep the existing fixed index sidebar on desktop and compact sticky navigation on mobile. Main content remains left-aligned on a centered notebook page. The overview keeps three summary columns, but the daily goal and review reminder become small pastel notes; focus, activity, and topic progress remain quieter ruled-paper sections. Practice rows and dialogs retain the existing information hierarchy and controls.

```text
┌────────────── index ──────────────┐  ┌──────── Today’s notebook page ─────────┐
│ algopace      taped label         │  │ hand-lettered heading       date slip │
│ Overview                          │  │ progress sheet | yuzu goal | sakura  │
│ Practice list                     │  │ focus notes              weekly marks│
│ Review queue                      │  │ topic progress · ruled index rows    │
│ Topics …                  avatar │  └───────────────────────────────────────┘
└───────────────────────────────────┘
```

## Interaction and material rules

1. Use a subtle ruled-paper surface and a single notebook-margin accent to establish the motif.
2. Reserve sticky-note colors for reminders and actionable summaries, not every card.
3. Keep navigation, data, and form controls crisp; use small paper shadows and tactile focus/hover states.
4. Add motion only to explain interaction, and respect reduced-motion preferences.
5. Keep all existing navigation, practice, review, progress, LeetCode, and sign-in behaviors intact.
6. Preserve keyboard focus visibility, sufficient contrast, and the current responsive breakpoints.

## Design review

Cream and beige are required by the brief, but a generic cream-and-serif landing-page treatment would not fit a working DSA journal. This system instead uses a disciplined sans-serif interface, limited handwritten lettering, ruled index lines, a red margin cue, and only two functional sticky-note colors. The distinctive detail is the notebook page itself; extra decoration should be removed if it competes with the practice data.
