# Design

The source of truth for values is `constants/tokens.ts`. This file records the decisions behind them. Screens never use raw hex: read the theme with `useTheme()`.

## Idea: the day as a band of time

The signature element is `TimeBand` (`components/ui/time-band.tsx`): a 24-hour band with each shift at its true position and length.

- Night shifts get a square edge where they cross midnight and continue on the next day.
- It is used at three sizes:
  - 40dp for the selected day on Roster
  - 12–16dp for the next shift, the Break screen and the time picker
  - 4dp in each calendar cell
- Overlapping shifts stack in lanes.
- Ink marks "now" and the running break.

All boldness is spent here. Everything else stays quiet.

## Colour

Cool neutral surfaces with deep blue ink. Light and dark themes follow the system setting.

| Role | Light | Dark |
|---|---|---|
| bg | `#F3F5F8` | `#0E1320` |
| surface (sheets, selected-day band) | `#FFFFFF` | `#171D2D` |
| track (empty band, inputs) | `#E3E7EE` | `#252D42` |
| line | `#D3D9E3` | `#323B55` |
| ink (text, primary buttons, selection) | `#14244A` | `#E7EBF4` |
| inkMuted | `#4D5A73` | `#A2ACC0` |
| onInk | `#FFFFFF` | `#0E1320` |
| danger | `#B3261E` | `#FF8A80` |

**Colour always means a shift.** Shift colours follow the sky, and are used only as band fills, dots and swatches, never as text.

| Shift colour | Light | Dark |
|---|---|---|
| morning | `#AD7A00` | `#E9B949` |
| afternoon | `#2F74C0` | `#6AA8EC` |
| evening | `#C2456B` | `#EE86A3` |
| night | `#4C46B6` | `#9590F2` |
| teal (extra swatch) | `#1F8A7E` | `#4CC3B5` |
| plum (custom type; extra swatch) | `#8250B8` | `#BE97EA` |

Contrast:
- Text is at least 6.3:1 in both themes.
- Shift fills are at least 3:1 against the background.

**Saved colours are never rewritten.** At render time, `resolveShiftColor` (`lib/shift-display.ts`) maps them:
- Legacy default colours on standard types (morning, afternoon, evening, night) take the type's colour.
- Legacy colours on custom shifts map to the nearest new swatch.
- A new swatch's stored value is its light hex.
- Unknown colours are shown as saved.

## Type

Barlow (OFL), bundled in `assets/fonts/` and loaded at runtime with `useFonts`. Weights 400, 500 and 600, with tabular figures (`tnum`) for every time and counter. No monospace.

| Role | Size / line | Default weight | Font-scale cap |
|---|---|---|---|
| label | 12/16 | 500 | — |
| secondary | 14/20 | 400 | — |
| body | 16/22 | 400 | — |
| title | 20/26 | 600 | 1.6× |
| display (shift times) | 32/38 | 600 | 1.3× |
| hero (countdown) | 64/72 | 500 | 1.2× |

Section headings are `secondary` semibold muted in sentence case. No eyebrows, no uppercase tracking.

## Shape, space, depth

- **Radii, by role:**
  - 4 for bands and bars
  - 12 for buttons, chips, inputs, day cells and row press states
  - 28 for sheet tops
- **Space:** 4 / 8 / 12 / 16 / 24 / 32 / 48. Screens pad 16. Sections are separated by 32 and grouped by space and type, not boxes.
- **Surfaces** only where they mean something: sheets, and the selected-day band panel.
- **No shadows, gradients, glass or glow.**

## Icons

Ionicons, outline variants only (the `IconName` type enforces it), at 20 or 24dp. Icons are decorative inside labelled pressables. Emoji appear only where the user chose them (shift icon, custom holiday art).

Shift types have their own drawn set in the same outline style (1.5 stroke on a 24 grid, round ends), in `assets/icons/shift/`: morning sunrise, afternoon sun, evening sunset, night moon with stars, custom clock. They're rendered by `ShiftIcon` / `ShiftKindIcon` through `expo-image` `tintColor`, always in the shift's colour (ink-on-ink chips use `onInk`; turned-off shifts use `inkMuted`). A user-chosen emoji replaces the drawn icon; the old type-default emojis never show. The festival artwork in `assets/festival-icons/` is the only illustration. The CloudGrains logo (`assets/brand/`, light and dark variants) appears only in Settings → About; its orange is brand artwork and is exempt from the "colour means a shift" rule.

## Components (`components/ui/`)

| Component | Role |
|---|---|
| `Screen` | Safe area, background, plain title, optional pinned footer, loading state |
| `Text` | Six variants, tone, weight, tabular figures |
| `Button` | primary (ink), secondary (outline), text, danger; 48dp minimum, pressed overlay |
| `ListRow`, `SwitchRow`, `ListGroup` | Grouped rows; groups bleed so row text aligns with content |
| `Chip` | 40dp visual, 48dp target; radio, checkbox or button role |
| `Sheet` | Bottom sheet; Back and close dismiss; optional pinned footer |
| `TimeBand` | The signature band |
| `Icon` | Outline-only wrapper |
| `ShiftIcon` | A shift's type icon in its colour, or the emoji the user chose |
| `DayDial` (`components/break/`) | The time band bent into a 24-hour ring: 96 ticks of 15 min in shift colours, the break in ink, a now dot, countdown in the centre. One entrance (turns 30° into place, 250ms, skipped with reduced motion) |

Every pressable has a role, a label, a pressed state and a target of at least 48dp.

## Motion

Only in response to a tap or a state change, at 150 / 200 / 250ms:
- Sheets slide in over 250ms, with the backdrop fading over 200ms.
- "More" in the shift editor fades in.

Every animation uses `ReduceMotion.System`. There is no looping or ambient motion.

## Copy

Short, plain, sentence case. "Break", never "AFK", in the UI. Notification titles and the spoken reminder messages are unchanged by decision (`constants/afk.ts`).
