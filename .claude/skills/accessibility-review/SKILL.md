---
name: accessibility-review
description: Accessibility and usability review against WCAG 2.2 AA for the physiotherapy site and programmes - text contrast, readable typography, keyboard navigation and focus, accessible buttons, forms and dialogs, image and video alternatives, mobile touch targets, loading states and error messages, reduced motion and multilingual markup. Use before publishing any page or component, when building forms, modals, players or filters, and when the user asks for an accessibility or usability check.
---

# Accessibility review

Many users are in pain, older, on a phone, or reading in their second language. Accessible is
the baseline, not a feature. Target **WCAG 2.2 level AA**.

## 1. Contrast and colour

- Body text: at least 4.5:1. Large text (≥ 24 px, or ≥ 18.7 px bold): at least 3:1.
- UI components and focus indicators: at least 3:1 against what is around them.
- Check **both** light and dark mode: the site uses `light-dark()` tokens. Gold (`#e0ae4a`) on
  white fails for text, so use `--goldink` for text.
- Never rely on colour alone. Completed days get a ✓ as well as green; red-flag warnings get an
  icon and a heading.
- Measure contrast; do not estimate it. For example, use a Playwright script computing the WCAG
  contrast ratio from computed styles, or axe-core.

## 2. Typography and reading

- Base size ≥ 16 px, line-height ≥ 1.5, paragraph width ≤ ~75 characters.
- Text resizes to 200 % without loss. At 320 px wide there is no horizontal scrolling (reflow).
- Plain language: short sentences, one instruction per step, units always written out.
- Each language block carries a correct `lang` attribute (`ro`, `ru`, `en`, `uk`, `es`, `it`,
  `zh`) so screen readers pronounce it correctly. Hidden languages use `display:none`, not only
  `opacity`.

## 3. Keyboard and focus

- Every interactive element is reachable with Tab in a logical order and operable with Enter or
  Space. Escape closes dialogs and menus.
- Visible focus with `:focus-visible` (the site already defines it): a 2–3 px `--blue` ring,
  never `outline:none` without a replacement.
- Modals (exercise player):
  - `role="dialog"`, `aria-modal="true"`, labelled by their title;
  - focus moves into the modal on open and is trapped there;
  - focus returns to the trigger on close.
- Skip link "Skip to content" as the first focusable element.
- Custom controls (filters, day chips, toggles): use `<button>` with `aria-pressed` or
  `aria-selected`, not clickable `<div>`.

## 4. Buttons, links and forms

- Buttons do things; links go places. Names are specific: "Start day 3", not "Click here".
- Icon-only buttons have `aria-label` (sound on/off, close, next).
- Touch targets ≥ 44 × 44 CSS px with ≥ 8 px between them (WCAG 2.5.8 minimum is 24 px, but use
  44 px here).
- Form fields have visible `<label>`s. Required fields are marked in text. Inputs use the right
  `type` and `inputmode` (pain score: `inputmode="numeric"`, min 0, max 10).
- Consent checkboxes: a real `<input type="checkbox">` with a label. The disabled buy button
  explains why it is disabled in adjacent text, linked with `aria-describedby`.

## 5. Images, 3D and video

- Informative images have alt text that states what matters clinically:
  "Side plank on the forearm, finish position, hips in line with shoulders and ankles".
- Decorative images use `alt=""`.
- Canvas or 3D viewers have `role="img"` with an `aria-label` and a text equivalent next to them
  (the numbered steps).
- Video: captions, no essential information only in sound, no autoplay with sound, pause control
  available.
- Animations respect `prefers-reduced-motion`. Provide a pause or play control for any motion
  longer than 5 seconds.

## 6. Loading, status and errors

- Loading:
  - skeleton or spinner with a text label ("Loading exercise…");
  - `aria-busy="true"` on the region while loading;
  - the page is usable if JavaScript or the 3D engine fails (progressive enhancement).
- Status messages ("Saved", "Set done", "Day 7 ticked") are in an `aria-live="polite"` region.
- Errors:
  - say what happened, why, and what to do: "This licence key is already active on 2 devices.
    Remove a device from your account or contact support.";
  - shown next to the field and announced;
  - never only a colour change.
- Timers (rest countdown) can be paused or skipped. Nothing times out without warning.

## 7. Mobile

- Test at 360 × 740 and 390 × 844, portrait and landscape.
- No horizontal scroll. Sticky elements do not cover content or focused fields.
- Respect safe-area insets. Pinch-zoom stays enabled (no `user-scalable=no`).
- The primary action is reachable with one thumb.

## How to run the review

1. Automated:
   - run axe-core in Playwright on each page in light and dark mode, at 360 px and 1280 px;
   - record the violations.
2. Keyboard pass: Tab through the whole page and every modal. Write down any trap or invisible
   focus.
3. Screen-reader spot check (VoiceOver or NVDA) of: the header, one exercise, the session
   player and the checkout.
4. Report findings as
   `[WCAG x.y.z] location — problem — fix — severity (blocker / major / minor)`.

Fix blockers before publishing. Do not claim AA conformance unless every check above has been
run.
