---
name: physiotherapy-visual-design
description: Visual design system for the DUT RECOVERY THERAPY physiotherapy site and its rehabilitation programmes. Use when creating or restyling any page, section, landing page, exercise card, pricing block, hero or animation, or when choosing colours, typography, spacing or layout. Defines the clinical white / light-grey / medical-blue palette, type scale, card styles and motion rules so every page shares one identity. Not for page structure or user flows (use rehabilitation-ui) or for contrast and keyboard checks (use accessibility-review).
---

# Physiotherapy visual design

The site is a premium, clinical, international physiotherapy brand. It should read like a
modern medical practice, not like a template. Every visual decision below extends what is
already in `index.html`. Do not replace the existing tokens. Add to them.

## Before you change anything

1. Read the `:root` block and the first `<style>` element in `index.html`. The site is one
   static HTML file with inline CSS and no build step. Keep it that way unless the user asks
   for a framework.
2. Reuse existing custom properties (`--bg`, `--ink`, `--muted`, `--line`, `--surf`,
   `--navy`, `--gold`, `--goldink`, `--led`). They already use `light-dark()` for dark mode.
   A new colour gets a new token with both a light and a dark value, never a raw hex in a rule.
3. Keep the brand name in capitals: **DUT RECOVERY THERAPY**.

## Palette

| Role | Token | Light | Dark | Use |
|---|---|---|---|---|
| Page background | `--bg` | `#ffffff` | `#081226` | body |
| Surface / section band | `--surf` | `#f3f6fb` | `#0d1932` | alternating sections, cards on white |
| Ink | `--ink` | `#0d1b33` | `#e8edf6` | body text, headings |
| Secondary text | `--muted` | `#4a5873` | `#a7b2c6` | captions, meta |
| Hairlines | `--line` | `#e2e7f0` | `#1c2b49` | borders, dividers |
| Brand navy | `--navy` | `#0e2a5e` | `#0b2050` | header, primary buttons, sign panels |
| Medical blue (add) | `--blue` | `#1f5fc4` | `#5b9bff` | links, active states, focus ring, selected filters |
| Accent gold | `--gold` | `#e0ae4a` | same | thin accents, medals, dividers; never body text on white |
| Success (add) | `--ok` | `#14966d` | `#3cc795` | completed days, positive states |
| Caution (add) | `--warn` | `#b26b00` | `#e6b24e` | safety notes |
| Stop (add) | `--bad` | `#c62f28` | `#ff7066` | red-flag symptoms only |

Rules:
- About 80% of any screen is white or light grey, about 15% navy/blue, at most 5% gold or
  status colour.
- Red is reserved for safety warnings and for muscle highlights in exercise visuals. Do not use
  it for decoration.
- Gradients: at most one subtle navy-to-blue gradient per screen (hero or primary CTA).
  No rainbow or neon gradients.

## Typography

- Headings: Montserrat 700–800. Body: Inter 400–500 (already loaded).
- For academic or atlas content (Latin labels, citations), a serif such as Source Serif or
  Cormorant Garamond is allowed, but only for those elements.
- Scale (use `clamp()` for headings):
  - h1 `clamp(2rem, 5vw, 3.2rem)`, line-height 1.1;
  - h2 `clamp(1.5rem, 3.4vw, 2.2rem)`;
  - h3 `1.15–1.3rem`;
  - body `1rem / 1.6`;
  - small `0.85rem`.
- Line length 60–78 characters for paragraphs (`max-width: 70ch`).
- Uppercase only for short labels (kicker text, badges), with `letter-spacing: .12–.2em`.

## Spacing and layout

- 8 px base grid. Section padding `56–96px` desktop, `40–56px` mobile.
- Content width `min(1120px, 100% - 32px)`. The 16 px side gutter on phones is mandatory.
- Radii: cards 16–20 px, buttons 12–14 px, chips 999 px.
- Shadows: one soft elevation, for example `0 20px 50px -30px rgba(14,42,94,.45)`.
  No hard black shadows.

## Components

**Exercise card**
- 16:10 media area on top (photo, illustration or video poster), with the exercise code in a
  small navy badge in the corner.
- Name in Montserrat 700, then one line saying which muscles it targets.
- Dose chip (`3 × 10 · each side`) in light blue on `--surf`.
- Optional stage dots in the stage colours.
- Whole card is one clickable element. Hover lifts by 2 px and deepens the shadow. Focus shows
  the `--blue` ring.

**Landing page hero**
- Navy band with one strong headline, one supporting sentence, one primary CTA and one
  secondary link.
- One authentic visual: a real photo of the therapist, or the 3D atlas.
- Under the hero, a trust row of 3–4 short facts with numbers.

**Pricing block**
- One card, price large, what is included as a checklist, the legal consent checkboxes directly
  above the buy button, and no hidden conditions.

**Sign / brand panel**
- Navy rectangle, white MONTSERRAT wordmark "DUT RECOVERY", gold "T H E R A P Y" underneath,
  thin gold rule. Use it consistently in the site, the PDFs and the 3D clinic scenes.

## Motion

- Duration 150–300 ms for UI, up to 700 ms for one celebratory moment (stage complete).
- Easing `cubic-bezier(.2,.8,.2,1)`. Animate `transform` and `opacity` only.
- Scroll-reveal is subtle: 8–16 px translate plus fade.
- Wrap all non-essential motion in `@media (prefers-reduced-motion: no-preference)`. The site
  already does this, so keep the pattern.
- No auto-playing sound. Sound is opt-in and remembered.

## Avoid (generic AI-template signals)

- Stock "glassmorphism" cards on purple gradients, emoji as icons, three identical feature
  cards with generic icons, oversized blobs, fake testimonials, fake client logos,
  lorem-ipsum statistics.
- Images that look generated and are presented as real patients or real clinical results.
  See the exercise-illustration skill.

## Checklist before handing back

- [ ] Only tokens used, with a light and a dark value for every new colour.
- [ ] Looks right at 360, 768, 1280 and 1600 px wide. No horizontal scroll at 360 px.
- [ ] Tested in dark mode.
- [ ] Motion is respected under `prefers-reduced-motion`.
- [ ] Brand written as DUT RECOVERY THERAPY.
- [ ] Contrast and keyboard checks handed to the accessibility-review skill.
