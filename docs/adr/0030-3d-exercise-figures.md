# 0030. 3D exercise figures: one posable body instead of pictograms and photos

- Status: accepted; superseded in part by ADR-0031
- Date: 2026-12-30
- Supersedes in part: ADR-0021 and ADR-0022 (a pictogram is no longer the
  first choice), ADR-0025 ("a pictogram wins" over photos stays, but a figure
  wins over both)

## Context

Only 14 exercises have a pictogram, drawn from 2D joint positions measured in
the owner's clips. Depth and facing are lost, so several cannot be read (the
inverted row, the windshield wipers, the suitcase march). Most other exercises
show two stills whose origin is unverified (ADR-0025). The owner asked for a
better model for all of them, and approved a prototype of a 3D figure.

## Decision

- **One 3D body performs every exercise**, drawn live with three.js. The
  lifter can turn it, and the working muscles are coloured on it.
- **The body is our own.** `scripts/build-figure-body.mjs` sculpts it from
  simple solids and writes `src/assets/figure-body.bin` (about 190 KB). No
  outside model, so there is no licence to track.
- **An exercise is a few lines of code** (`src/lib/figure/exercises/`): where
  the hips, hands and feet are during the rep. Inverse kinematics finds the
  rest, so planted feet and gripping hands cannot slide.
- **Poses are written by hand** from the shipped instructions. This reverses
  the rule that joint positions are always measured from video. In exchange,
  the owner checks each exercise's form, and tests check every
  frame of every rep: targets within reach, nothing under the floor, no jumps.
- **Order: figure, then stored animation, then photos.** Found by
  `normalizeExerciseName` of the current name, like photos. The figure's
  muscles are part of its code, not read from the exercise's attributes.
- **Loaded on demand.** three.js and the body (about 340 KB compressed in
  all) are fetched when a figure is first opened, and precached for offline
  use. They are not in the start-up bundle.
- **A phone that cannot draw it** gets the picture it had before, or a line
  saying the figure could not load.
- **Nothing stored changes.** No Dexie version, no backup change, and
  imported animations stay on the phone.

## Consequences

- All 72 starter exercises have a figure. The photos and pictograms remain as
  the fallback; whether the bundled ones can go is a later decision.
- Steps, circles and jumps loop (`cycle`). A one-sided exercise shows one side.
- A renamed exercise loses its figure, as with photos.
- An animation the lifter imported is hidden where a figure exists.
- three.js is a new runtime dependency.
- Rejected: restyling the pictograms (the missing depth stays missing);
  generated or licensed video (large files, licences, inconsistent looks);
  a model from an asset store (licence and size).
