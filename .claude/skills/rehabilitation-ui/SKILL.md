---
name: rehabilitation-ui
description: Information architecture and interaction patterns for the commercial physiotherapy platform - exercise library, anatomical categories, search and filters, exercise detail pages, programme pages with stages and progression levels, daily guided sessions, programme previews, PDF export, navigation and the purchase flow. Use when adding or restructuring pages, navigation, flows, filters, programme or session screens, or the checkout and access experience. Visual styling comes from physiotherapy-visual-design; accessibility checks from accessibility-review.
---

# Rehabilitation UI

Simple, calm and obvious. A patient in pain should be able to open the site and start today's
session in one tap. A student should be able to find any exercise in two.

## Architecture constraints

- The public site (`index.html`) is a single static HTML file with inline CSS/JS, deployed as
  static files (Cloudflare Pages / GitHub Pages). New pages are new static HTML files linked
  from it, unless the user approves a framework or build step.
- Language switching follows the existing pattern: `html[data-lang]` plus elements with a `lang`
  attribute, hidden by CSS when not active. Supported: RO, RU, EN, UK on the site; the paid
  programmes also have ES, IT and ZH.
- No dependency on external CDNs for anything essential. If a script fails, the page still
  works (progressive enhancement).
- Progress is stored per user. Use localStorage only as a cache; the source of truth is the
  licensed account once payments exist.

## Page map

1. **Home**: who the therapist is, services, programmes, contact. This exists already.
2. **Programmes index**: one card per programme (for example "Lumbar disc herniation, 50 days").
3. **Programme page** (sales):
   - who it is for and who it is not for;
   - stages overview;
   - a free preview of day 1 or 2–3 exercises;
   - evidence summary;
   - price, access duration and number of devices;
   - informed consent and the buy button;
   - FAQ.
4. **Programme app** (after purchase):
   - "Today's session" first;
   - stage bar;
   - calendar (collapsible);
   - exercise library (collapsible);
   - evaluation table;
   - bibliography and consent (collapsible).
5. **Exercise library**: all exercises with search and filters.
6. **Exercise detail**: media, steps, dose, mistakes, variations, rationale, references.

## Exercise library

- **Filters**, combinable and shown as chips:
  - anatomical region (lumbar, thoracic, cervical, hip, knee, shoulder);
  - category (mobility, motor control, strength, nerve gliding, stretching, functional,
    breathing);
  - position (supine, prone, side-lying, quadruped, kneeling, seated, standing);
  - equipment (none, band, dumbbell, chair, wall, step);
  - level (1–5).
- **Search** matches name, code, target muscles and synonyms in every language.
- Results show count, an empty state with a "clear filters" action, and keep their order stable.
- Card content and look as defined in physiotherapy-visual-design.

## Programme and session patterns

- **Progression levels**: stages 1–5 plus maintenance. Each stage states its goal, its duration
  and its objective criteria to move on (for example "sit 30 min without leg pain").
- **Today's session**: one ordered list grouped into warm-up → main → cool-down, with
  sets × reps chips, then one big Start button.
- **Guided player**:
  - shows "Set k of n";
  - the primary action is centred and high-contrast;
  - after a set, a rest countdown that can be skipped;
  - automatic mode is optional;
  - the last exercise shows "Finish session".
- **End of session**: congratulation, pain score 0–10 (whole affected area), auto-tick the day,
  then "Start day N+1".
- **End of stage**: celebration, short evidence-based encouragement, "Start stage N+1".
- Keep detail text behind disclosures. The default view is short.

## Purchase and access

- One price, shown with what is included (duration, devices, languages), with no hidden
  subscription.
- Consent checkboxes sit directly above the buy button. The button stays disabled until both
  are ticked, and a sentence explains why.
- The checkout opens the payment provider (for example Lemon Squeezy).
- After payment the user gets a licence key or link, and the success page explains activation
  in three steps.
- Errors are clear and actionable: payment failed, key already used on 2 devices, access
  expired. Each one offers a next step (retry, contact, renew).
- Never collect health data at checkout.

## PDF presentation

- "Download programme (PDF)": an A4 print stylesheet or a generated PDF.
- It contains: cover with the DUT RECOVERY THERAPY brand, the stage table, each day's exercises
  with start and finish images, dose and steps, the safety page and references.
- Page header with programme name and page numbers. No interactive-only content (hide buttons
  with `@media print`).
- Add a licence footer: "Licensed to <name/email>, personal use".

## Navigation

- Sticky top bar with logo, max 5 items, language switcher and a primary CTA. On mobile it
  becomes a hamburger with full-screen focus-trapped navigation.
- In the programme app, do not stick extra bars over the content. A single stage bar sits
  above Today's session and scrolls with the page.
- Deep links: `#e15` opens an exercise and `#day-12` opens a day. The back button closes modals.

## Definition of done

- [ ] Works at 360 px wide with one hand. Primary action reachable without scrolling sideways.
- [ ] Every flow tested end to end (open → session → finish → next day; library search →
      detail; buy → activate).
- [ ] Empty, loading and error states designed.
- [ ] Copy reviewed by medical-content-review where clinical.
- [ ] Accessibility checks passed (accessibility-review).
