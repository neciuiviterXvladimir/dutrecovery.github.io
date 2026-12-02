---
name: anatomy-accuracy
description: Anatomical and biomechanical correctness checks for every exercise demonstration (3D poses, illustrations, photos, video and the text that describes them). Use when creating, editing or reviewing an exercise animation, keyframe, pose, illustration, muscle highlight or exercise description, or when a user reports that a movement looks unnatural. Checks proportions, joint ranges, spinal alignment, contact with the floor, movement direction, start and end positions, and which muscles are highlighted. Never invents anatomy.
---

# Anatomy accuracy

An exercise demonstration is clinical instruction. A wrong joint angle teaches a patient to
move wrongly. Treat every pose as something a physiotherapist will scrutinise.

## Ground rules

- Never invent anatomical structures, muscle actions, nerve paths or joint ranges. If you are
  not sure, say so and look it up (standard texts: Kapandji, *The Physiology of the Joints*;
  Neumann, *Kinesiology of the Musculoskeletal System*; Terminologia Anatomica for names).
- The written instruction, the start position, the end position and the visual must describe
  the same movement. If they disagree, the text (reviewed by the physiotherapist) wins. Fix the
  visual, or flag the conflict.
- A stylised 3D figure is a teaching aid, not a validated clinical model. Do not describe it as
  "anatomically exact".

## Checks for every pose or frame

### 1. Proportions and segment lengths
- Segment lengths stay constant through the movement. A limb must never stretch to reach a
  target. Thigh ≈ shank, upper arm ≈ forearm + ~10 %.
- Hands reach only what an arm of normal length can reach from that shoulder.

### 2. Contact with the environment
- Nothing passes through the floor, mat, wall, chair or bench: head, hands, elbows, knees, feet,
  pelvis.
- Supporting contacts are planted and do not slide: feet in bridges and squats, knees in
  quadruped and kneeling planks, forearm and elbow in side planks.
- Lying positions (supine, prone, side-lying) keep head, shoulders and pelvis on the mat unless
  the exercise says otherwise.

### 3. Joint ranges (active, healthy adult, approximate)

| Joint | Range |
|---|---|
| Hip | flexion 0–120°, extension 0–20°, abduction 0–45°, internal/external rotation ~35–45° |
| Knee | 0–140° flexion; no hyperextension in demonstrations |
| Ankle | dorsiflexion ~20°, plantarflexion ~50° |
| Lumbar spine | flexion ~40–50°, extension ~20–30°, side-bend ~20°, rotation small (≈5° per level, lumbar total ~10–15°) |
| Thoracic spine | carries most of the trunk rotation |
| Shoulder | flexion ~180°, abduction ~180° only with scapular upward rotation |
| Elbow | 0–145° |

A pose outside these needs a clinical reason written in the exercise text.

### 4. Spinal alignment
- "Neutral spine" means the natural lumbar lordosis is kept: pelvis not tucked, ribs not flared.
- Hinge patterns (deadlift, hip hinge, good-morning) move at the hip, not the lumbar spine.
- Rotation exercises (open book, thread-the-needle) rotate the thoracic spine. The pelvis stays
  still unless stated.
- Extension (McKenzie press-ups, sphinx): the pelvis stays on the mat and the elbows stay under
  or slightly ahead of the shoulders.

### 5. Feet, hands and orientation
- Foot orientation must match the instruction. Examples: foot flat on the mat in hook-lying;
  toes to the ceiling when the leg is lifted; top of the foot on the mat in kneeling planks.
- The foot does not spin or flip during a movement unless the exercise is a rotation.
- Palms on the floor for support. Forearms parallel when bearing weight.

### 6. Movement path
- One clear plane per movement unless the exercise is multi-planar. Knees track over the toes;
  no unintended valgus.
- The return path mirrors the outgoing path. No pausing mid-air unless the instruction says
  "hold".
- In a figure-4 stretch the crossed leg moves together with the leg being pulled, ankle resting
  on the opposite knee.

### 7. Muscle highlighting
- Highlight only muscles that the evidence-reviewed text names as working or stretched.
- Working and stretched may use different intensities, but both stay in the agreed red.
  The breathing / diaphragm zone uses the same red unless the design system says otherwise.
- Do not highlight a muscle that is mechanically lengthening as if it were contracting
  concentrically.

## How to verify (project tooling)

The 3D programme (built outside this repository) uses a solver that returns joint positions per
keyframe. When you work on it, script these checks instead of eyeballing them:

- every keyframe and in-between (t = 0, .25, .5, .75, 1): y of head, wrists, elbows, knees,
  ankles and pelvis ≥ 0 (floor), and ≥ mat thickness where on the mat;
- segment lengths constant;
- support points move less than 2 cm while they are meant to be planted;
- lateral knee drift less than 2–3 cm in sagittal-plane exercises.

Then render the start, middle and end frames from two angles (front-oblique and side) and
look at them before reporting done.

## Report format

For each exercise reviewed, report:
`CODE — OK` or `CODE — issue: <what> → fix: <what changed> → verified: <how>`.
List anything you could not verify, and anything that needs the physiotherapist to confirm.
