---
name: exercise-illustration
description: Production standard for exercise media and exercise pages - photos, medical illustrations, 3D animation and video, plus the fixed content fields every exercise must have (start position, finish position, movement direction, numbered steps, common mistakes, easier and harder variations). Use when adding or editing any exercise, sourcing or generating exercise images or video, writing alt text for exercise media, or deciding how an exercise is presented. Covers licensing and provenance of media. Anatomical correctness of the pose itself is checked by the anatomy-accuracy skill.
---

# Exercise illustration

Every exercise in the library and in every programme is presented in the same structure and
backed by media whose origin is known.

## 1. Required content fields (per exercise, per language)

| Field | Content | Example |
|---|---|---|
| `code` | stable id | `E15` |
| `name` | short, common clinical name | "Glute bridge" |
| `target` | main muscles or goal, one line | "Gluteus maximus, hamstrings; lumbo-pelvic control" |
| `start` | start position, one sentence | "Lie on your back, knees bent, feet hip-width on the mat." |
| `finish` | finish position, one sentence | "Hips lifted to a straight shoulder–hip–knee line." |
| `direction` | movement direction and plane | "Pelvis moves up and back down in the sagittal plane." |
| `steps` | 2–4 numbered imperative steps, one action each | |
| `dose` | sets × reps or sets × seconds, side, rest | `3 × 10 · 3 s hold · rest 45 s` |
| `mistakes` | 1–3 common errors, each with the correction | |
| `easier` | regression | "Smaller range, feet closer" |
| `harder` | progression | "Single-leg bridge (E21)" |
| `muscles.working` / `muscles.stretched` | anatomical names | |
| `why` | clinical rationale with citation numbers | reviewed by the medical-content-review skill |
| `media` | list of assets with provenance (see section 3) | |

Rules:
- Steps are short, active and concrete. Put the first step on screen and the rest of the detail
  behind a "Details" disclosure.
- Dose is always explicit: never "a few times" or "daily as tolerated" without numbers.
- Variations link to existing exercise codes where possible.
- All seven programme languages (EN, RO, RU, ES, IT, UK, ZH), or the four languages of the
  public site (RO, RU, EN, UK), must have every field. Fall back to EN only temporarily, and
  record it as a TODO.

## 2. Media types and when to use them

| Type | Best for | Requirement |
|---|---|---|
| Real photograph | Start and finish positions, real equipment | Model release signed; shot on a plain background; same model, clothing and mat across a programme |
| Medical illustration | Anatomy, muscles, disc and nerve mechanics | Drawn from verified references; muscles named in Latin and the local language |
| 3D animation | Showing the movement path and tempo | Checked by anatomy-accuracy; shows start → finish → return; contacts planted |
| Video | Tempo, breathing, real-world technique | Filmed by or with the physiotherapist; captions; no music required to understand it |

Each exercise needs at minimum one start visual, one finish visual (or an animation covering
both), and an arrow or animation showing the direction.

## 3. Licensing and provenance

- Record for every asset: source, author, licence, date, and whether it was AI-generated.
  Store it next to the asset (for example `media/E15/credits.json`) or in the exercise data.
- Acceptable sources:
  - own photos and video;
  - commissioned work with a written licence;
  - stock with a commercial licence;
  - CC0 / CC BY (attribute);
  - CC BY-SA only if share-alike is acceptable for the derivative.
- Never use images found by search without a licence, or anatomy images cropped from textbooks
  or atlases.
- AI-generated images or video:
  - only as clearly labelled illustration ("illustrative image");
  - never presented as a real patient, a real clinic photo, a real result or a clinically
    validated instruction;
  - must still pass anatomy-accuracy;
  - prefer the 3D figure or real photos for anything instructional.
- Photos of real people need consent for commercial use. Remove other people from the frame,
  as the clinic photo was handled earlier.

## 4. Visual conventions

- Same camera height per position family (floor exercises low-oblique, standing exercises at hip
  height, side view for hinge and sagittal movements).
- Movement arrows in `--blue`, 3–4 px, with an arrowhead. Hold markers as a small clock icon with
  seconds.
- Muscle highlight in red at about 60–90 % opacity over the body, never covering the face.
- Background: the DUT RECOVERY clinic scene or a plain light background. Equipment only if the
  exercise uses it.
- Alt text describes the position, not the file:
  "Glute bridge, finish position: hips lifted in a straight line from shoulders to knees".

## 5. Done means

- [ ] All content fields filled in every supported language.
- [ ] Start, finish and direction visible.
- [ ] Media provenance recorded; licences allow commercial use.
- [ ] Pose passed anatomy-accuracy.
- [ ] `why` text and claims passed medical-content-review.
- [ ] Alt text and captions written (see accessibility-review).
