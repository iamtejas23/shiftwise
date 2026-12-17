# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

People on rotating shifts (morning, afternoon, evening and overnight rotations, including shifts that cross midnight). They check the phone half-awake before work or one-handed on a break. The app has to answer three questions within a second:

1. When do I work next?
2. When does it end?
3. How much break is left?

## Product Purpose

Shiftwise is a personal shift roster and break timer that keeps all data on the device. Success means the user never has to work out their next shift or the time left on a break in their head, and the reminders reliably fire in the background.

## Positioning

The day is treated as a band of 24 hours. Every shift is drawn at its true position and length, so overnight shifts are visibly the same shape as the user's actual sleep and work. The break timer sits inside that same day.

## Operating Context

- Used before a shift (glance at the next start time), during a shift (start a break, glance at time left, return when reminded) and when planning a month (enter a rota, apply a 2-week rotating template, back it up).
- Often used in low light and in a hurry, one-handed, frequently with large system font sizes.
- Notifications, spoken prompts and vibration carry the break when the screen is off.

## Capabilities and Constraints

- **Roster:** shifts have a date range, repeat weekdays, start and end times (end may be earlier than start, meaning an overnight shift), a type (morning, afternoon, evening, night, custom), name, notes, emoji, colour, and reminders (before start, at end).
- **Templates and backup:** 2-week rotating templates; month and full-roster backup as copyable or shareable text; restore from pasted text.
- **Break timer:** 5–120 min with presets (15, 25, 30, 45); start, pause, resume, reset; reminders at ~82.5%, 95% and 100%. The spoken messages are fixed and must not change.
- **Holidays:** user-added holidays with bundled festival artwork, shown on the roster calendar and on the Break screen on the day.
- **Settings:** voice, vibration, test voice, shift reminders, resync, backup, notification permission, in-app APK update check.
- **Do not break:** storage keys, data types, the backup format, and the logic in `hooks/` and `lib/`. Saved shifts keep their own `color` and `emoji`. Old default colours are mapped at render time and never rewritten.
- **Dependencies:** any new dependency needs approval. Native-code dependencies need a new APK rather than an OTA update.
- **Terminology:** "Break" in the UI. "AFK" survives only in notification titles and spoken messages, by user decision (2026-12-17).

## Brand Commitments

- Name: Shiftwise. About credit: built by CloudGrains (logo in `assets/brand/`, website, email, GitHub), developer Tejas Mane.
- The festival artwork in `assets/festival-icons/` is kept, and it is the only illustration in the app.

## Evidence on Hand

Real user data lives on the device. There is no marketing copy, testimonials or metrics, so none should be invented.

## Product Principles

1. The answer comes before the controls: time is the largest thing on any screen.
2. Colour always means a shift, and nothing else.
3. Never lose or rewrite a user's data in the name of the design.
4. Feedback is instant; nothing makes the user wait or watch.

## Accessibility & Inclusion

- Text contrast of at least 4.5:1 in both themes.
- Touch targets of 48dp, each with a role and a label.
- Large system font sizes and 360dp-wide screens are supported.
- Reduced-motion settings are respected.
