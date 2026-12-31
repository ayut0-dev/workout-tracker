# Starter exercises (option A, list ①)

## Problem

The library starts empty, so the exercise picker (template editor and active
workout) shows nothing until the lifter imports or types exercises. The 14
bundled animations also attach to nothing, because the animation import never
creates exercises and none of the 14 names is in `programs/block-1.json`.

## Decision (owner, 2026-12-08)

Ship a starter exercise list and add it from Settings. The list is ①:
the 48 exercises of `programs/block-1.json` + the 14 exercises of
`src/assets/exercise-animations.json` = 62 exercises.

## Design

- **File:** `src/assets/starter-exercises.json`: `{ format:
  "workout-tracker-starter-exercises", formatVersion: 1, exercises: [{ name,
  measure }] }`. Names and measures only; muscles, instructions etc. still come
  from the animation import (ADR-0021 fills empty fields).
- **Kept in sync by a test:** every exercise in `programs/block-1.json` and
  every animation in the bundled file has a starter entry with the same
  measure, and no name appears twice (`normalizeExerciseName`).
- **Import (`src/db/starterExercises.ts`):** `planStarterImport(file, db)` →
  `{ toAdd, alreadyInLibrary }` (archived matches count as present, never
  restored); `addStarterExercises(db)` plans again inside one transaction and
  only adds. Never renames, changes a measure, or deletes.
- **UI:** Settings → "Starter exercises": button → preview ("adds 62, 0
  already in your library") → confirm. Loaded on demand like
  `readBundledAnimations`, so offline works via the precache.
- **Empty picker:** the "Your library is empty" text in `ExercisePicker` gains
  a link to Settings so a new user finds it.
- **ADR-0023:** supersedes ADR-0020 in part (the app now ships exercise
  names). Names are already public in the repo (block-1, ADR-0022), so no new
  wording is published.

## Slices (one issue → one PR each)

1. [x] **#125 Starter file + plan/add in `src/db` + ADR-0023** — data file, sync
   test, `planStarterImport` / `addStarterExercises` with tests (TDD).
2. [x] **#126 Settings button + preview + empty-picker link** — `useStarterImport`
   hook, `StarterImport` component, link in `ExercisePicker`.

## Measures of the 14 animation exercises (owner-confirmed 2026-12-08)

| Exercise | Proposed measure |
| --- | --- |
| Half-Kneeling Cable Chop (Rope) | weight-reps |
| Half-Kneeling Cable Overhead Side Bend | weight-reps |
| Bench-Straddle Kettlebell Adductor Shift | weight-reps |
| Half-Kneeling Single-Arm Dumbbell Press | weight-reps |
| Tall-Kneeling Dumbbell Curl to Press | weight-reps |
| Half-Kneeling Dumbbell External Rotation to Press | weight-reps |
| Inverted Row | reps |
| Seated Hip Rotation (Bench) | reps |
| Wall Knee Drive | reps |
| Supine Windshield Wiper (Kettlebell + Roller) | reps |
| Tabletop Windshield Wiper (Block + Stick) | reps |
| Weighted Couch Stretch | seconds |
| Plate Raise Squat Hold | seconds |
| Suitcase March | seconds |

## Review

- #125 built on `feat/issue-125-starter-exercises` (uncommitted): starter file (62), sync test, `planStarterImport` / `addStarterExercises`, ADR-0023. lint, typecheck, build and test pass (958 passed, 2 skipped).

---

# #138 Exercise photos: table and files (ADR-0025)

- [x] Look at the candidate photos for all 48 block-1 exercises.
- [x] Tests first, then `src/lib/exercisePhotos.ts`, 56 JPGs in `public/exercise-photos/`, `jpg` precached.
- [ ] Owner approves the table and judges the near misses (in the PR), before merge.
- [ ] #139 (UI and credit in Settings) is a separate PR.

Review: 28 matched, 9 with no good match. Of 11 near misses the owner accepted
N6 (Hamstring Stretch), N8 (Pogo Jump) and N11 (Vertical Jump): 31 in the table.

---

# #139 Exercise photos: show in the library (ADR-0025)

Stacked on `feat/issue-138-exercise-photos` (PR #141).

- [x] `src/lib/exercisePicture.ts`: animation wins, else photos, else nothing; nothing while the animation is still loading (test first).
- [x] `useExerciseAnimation` returns `null` for "none", so "loading" is distinct.
- [x] `ExercisePhotos` component with alt text; any photo shape (test first).
- [x] Credit section in Settings (test first).
- [x] Verify commands, self-review, check in the built app including offline.
- [ ] PR against the #138 branch, `@claude review`.

Review: lint, typecheck, build and test pass (992 passed, 2 skipped). Checked in
the built app with the preview server stopped: photos come from the service
worker; a renamed exercise with a stored animation shows only the animation; an
exercise with neither shows no image.

---

# #149 Exercise animation or photos while logging a workout

- [x] Tests first: the row appears for a picture alone, and a closed row draws none.
- [x] `useExercisePicture` and `ExercisePictureView`, shared by the Exercises tab and the workout card.
- [x] Verify commands, self-review, check in the browser at 390px.
- [ ] PR, `@claude review`.

Review: lint, typecheck, build and test pass (1005 passed, 2 skipped). In the
browser: the animation plays, photos show when there is no animation, an
exercise with neither has no row, and closing the row removes the picture.

---

# Video links for exercises with no animation and no photos (ADR-0024)

Of the 62 starter exercises, 14 have an animation and 31 have photos. 17 have
neither. Give 16 of them a video link; Easy Cardio can be any activity, so it
gets none.

- **How:** add `instructionsUrl` to their entries in
  `src/assets/exercise-instructions.json`. The format, the import (fills only
  empty fields), the safe-link check and the link on the workout card already
  exist (ADR-0020, ADR-0024). No schema, backup or UI change. The video opens
  in a new tab and needs a network; nothing is embedded or bundled.
- **On the phone:** import the included instructions again in Settings. An
  exercise that already has the text gains only the link; own links are kept.
- **Animations later:** an animation (from the owner's recording) can be added
  to any of them and shows beside the link.

Candidates. Existence, title and channel checked through YouTube's oEmbed on
2026-12-22; the videos themselves have **not** been watched.

| Exercise | Video | Channel |
| --- | --- | --- |
| 90/90 Hip Switch | https://www.youtube.com/watch?v=HUZimFZJZWU | Alejandro Matias |
| 90/90 Hip Hold | https://www.youtube.com/watch?v=rzu9OTtMYGU | The Movement Fix |
| Adductor Rockback | https://www.youtube.com/watch?v=YnzWnR-5fic | The Barbell Physio |
| Ankle Rocks | https://www.youtube.com/watch?v=Hm_Iu72bJJg | 80/20 Endurance |
| Bench Lat Stretch | https://www.youtube.com/watch?v=5v9e1hPknvA | Gos Training Systems |
| Bench Thoracic Extension | https://www.youtube.com/watch?v=VAzl0iFn_rk | Dr. Christy Lee |
| Chin Up (Assisted) | https://www.youtube.com/watch?v=bs02BThv4Lc | Live Lean TV Daily Exercises |
| Couch Stretch | https://www.youtube.com/watch?v=-rsIS-wl-ig | Seriously Strong Training |
| Dead Hang | https://www.youtube.com/watch?v=g0I7Jv3oqKw | Move All Ways |
| Doorway Chest Stretch | https://www.youtube.com/watch?v=YAtrTy1C2Fs | Melissa Cormier |
| Drop and Stick | https://www.youtube.com/watch?v=J_lxD4n18Fo | Knob Noster Physical Therapy |
| Knee-to-Wall Ankle Stretch | https://www.youtube.com/watch?v=NqgwyM9hXMI | Victoria Park Osteopaths |
| Seated Leg Press (Machine) | https://www.youtube.com/watch?v=7p84pgtt0Ug | ET Fitness LLC |
| Suitcase Carry | https://www.youtube.com/watch?v=y-hn_Ha1-RE | Dr. Carl Baird |
| Thoracic Rotation | https://www.youtube.com/watch?v=917w2gqZwZQ | Petroski Physio |
| Wall Slide | https://www.youtube.com/watch?v=lktFHyGhffk | KAIST Sports-Complex |

- [x] Owner approves the plan for the 16 exercises (2026-12-22).
- [ ] Owner watches the videos and swaps any that do not fit, before merge.
- [x] Test first: every starter exercise except Easy Cardio has an animation, photos or a link.
- [x] Add the links; note them in ADR-0024.
- [x] Verify commands, self-review.

Review: lint, typecheck, build and test pass (1006 passed, 2 skipped). In the
built app at 390px: importing again over instructions already imported adds
only the missing links and keeps the lifter's own link; the workout card shows
the video link.

# #119 Tidy up after the exercise pictogram stack

Class: bugfix plus small refactor. One PR.

**Repeated props: draw every one, do not reject.** `checkAnimation` is shared
with the backup restore, which refuses the whole file on the first problem. A
new rejection could make a backup of already stored data impossible to restore.
Drawing keeps every accepted file valid, with no format or ADR change.

- [x] Owner approves the plan.
- [x] Test first: two cables each run from their own anchor to the wrist nearer
  that anchor; two side rollers (`l` and `r`) are both drawn.
- [x] `src/lib/pictogram.ts`: loop over all cables and all side rollers. The
  rope still takes its direction from the first cable.
- [x] Test gaps: a mirrored side roller (the other `x2` branch), and the
  `layers: "front"` order with a cable and a side roller.
- [x] One `formatQuantity(count, singular, plural)` in `src/lib/quantity.ts`,
  with a test, used by all five import components
  (`InstructionsImport` and `StarterImport` had copies too). Not named `formatCount`:
  `src/db/instructions.ts` already exports a different one.
- [x] One `findFileSizeProblem(bytes, maxBytes, noun)` in
  `src/db/programFormat.ts`, used by both imports;
  `findAnimationFileSizeProblem` goes. Messages stay the same.
- [x] Self-review, verify commands, compare the bundled animations' scenes
  before and after (must be identical).

Review: the two repeated-prop tests failed before the fix and pass after it.
The 14 bundled animations give identical scenes at 24 phases, with and without
props. Lint, typecheck, build and test pass (1057 passed, 2 skipped).

---

# #165 Play an exercise's YouTube video inside the workout card

Class: feature. One issue, one PR. Owner chose "exercise how-to, in app"
(2026-12-29) over an easier link, any video, or own video files.

**Reverses ADR-0020 in part** ("a link is never fetched, embedded or
previewed"), and adds the app's first third-party content. New ADR-0028.

- **Behaviour:** an open Instructions row with a YouTube link shows a "Watch
  video" button. A tap replaces it with the player, inline at 16:9. Closing the
  row removes the player and stops the video. The link to YouTube stays, as the
  fallback when a video cannot be embedded or the phone is offline.
- **Privacy:** nothing is requested from YouTube before the tap: no thumbnail,
  no YouTube script. The player is a plain iframe on `www.youtube-nocookie.com`
  with `referrerPolicy="strict-origin-when-cross-origin"` (YouTube needs the
  origin to play). No workout data is sent.
- **Safety:** the iframe address is built from a checked video ID only, never
  from the stored URL. Links that are not YouTube stay plain links.
- **Unchanged:** Dexie schema, backup format, bundled links, worker.

- [x] Owner approves the plan.
- [x] ADR-0028; mark ADR-0020 superseded in part; update GLOSSARY.md.
- [x] Test first: `getYouTubeVideoId(url)` and `buildVideoEmbedUrl(id)` in
  `src/lib/video.ts` (watch, youtu.be, shorts, embed, m. links; rejects
  look-alike hosts and malformed IDs; keeps a start time out of scope).
- [x] Test first: `ExerciseVideo` component; no iframe before the tap or while
  the row is closed.
- [x] Verify commands, self-review, check in the built app at 390px.
- [ ] Owner checks on the iPhone home screen app: inline playback, and that the
  rest timer and its notification still work while a video plays.

Review: lint, typecheck, build and test pass (1080 passed, 2 skipped). In the
built app at 390px: no outside request before the tap; YouTube's real player
loads inline with the right video and stays loaded while a set is logged and
the rest timer starts; closing the row removes it. The video stream itself was
blocked by the sandbox's network, so playback is not confirmed. YouTube reports
all 16 bundled videos as playable when embedded.

---

# Stretch pole exercises with a video each

Status: ten exercises approved by the owner 2026-12-29.

## Problem

The library has no stretch pole exercises, so the lifter cannot log the
routine or look up how a movement is done.

## Proposal

Ship ten exercises: the "Basic Seven" routine and its three warm-up movements.
Each gets how-to text and its own video link, the same way as #155.

| Exercise | Japanese name | Measure | Video |
| --- | --- | --- | --- |
| Stretch Pole Chest Stretch | 胸開き運動 | seconds | `pBsUXbeNfXg` |
| Stretch Pole Butterfly Stretch | 膝開き運動 | seconds | `WxTN5D-eUDQ` |
| Stretch Pole Diagonal Stretch | 手足の対角運動 | seconds | `mAKXmLJzET8` |
| Stretch Pole Floor Scrub | 床磨き運動 | reps | `LGEARmv7JQk` |
| Stretch Pole Scapula Reach | 肩甲骨の運動 | reps | `DAUrRmEp1I4` |
| Stretch Pole Arm Flap | 鳥の羽ばたき運動 | reps | `oOY90cunhig` |
| Stretch Pole Foot Wiper | バイバイ運動 | reps | `fnPQpuBHoS4` |
| Stretch Pole Knee Shake | 膝緩め運動 | reps | `OvjDo2JMiWQ` |
| Stretch Pole Small Sway | 小さなゆらぎ運動 | seconds | `O3_bg4HbIHc` |
| Stretch Pole Breathing | 呼吸運動 | seconds | `2NCoVKP6EaM` |

The first nine videos are from 体幹ケア, the channel of the pole's maker (LPN).
Its playlist has no breathing video, so that one is from Izmic Be STUDIO. All
are in Japanese. Titles and channels were read from YouTube's playlist feeds.

## Changes

- [x] `src/assets/starter-exercises.json`: add the ten (62 → 72).
- [x] `src/assets/exercise-instructions.json`: add the ten (48 → 58), with text
  and link.
- [x] Tests: update both counts, and let the instructions file cover every
  starter exercise without an animation instead of exactly block 1.
- [x] ADR-0023 and ADR-0024: record that the lists now go beyond block 1.

No schema, import or UI change. On the phone: Settings → add the starter
exercises, then import the included instructions.

- [x] Owner checks the videos and the wording before merge (ADR-0024)
  (2026-12-30).

## No ready-made routine

The owner uses these as a warm-up, so no `programs/stretch-pole.json` ships;
the lifter adds the exercises to a workout or template.

Review: lint, typecheck, build and test pass (1056 passed, 2 skipped). In the
built app at 390px, the two Settings imports add all ten, and the workout card
shows the text and the video link.

---

# #160 Build a summary of the workout history for block planning (ADR-0032)

Class: feature. One issue, one PR. Status: **approved by the
owner 2026-12-31**, with both additions. Built.

Builds the summary only: no network request, no screen, no stored data, no
schema change.

## Sizes measured (2026-12-31)

- Block 1 repeated for 8 weeks (40 workouts, 958 sets), written as plain JSON:
  about 53,000 characters.
- Monthly bests: about 45 characters per exercise and month. At 20 exercises a
  month, 5 years are about 54,000 characters and 10 years about 108,000.
- So 5 years of history come to about 114,000 characters with the exercise
  list. The real history is only on the phone, so this is an estimate.

## Decisions

1. **Size limit: 200,000 bytes** of JSON. Room for 5 years of history with
   plenty to spare. Over the limit, in this order, stopping as soon as it fits:
   1. Shorten the detailed weeks one at a time, down to 4. What drops out
      moves to the monthly bests.
   2. Turn monthly bests into yearly bests, oldest year first.
   3. Still too big: return "too large" instead of cutting anything silently.

   Every exercise and every year trained stays. The issue says every *month*,
   which cannot be promised together with a limit, so that line changes.
2. **Cardio with time and distance:** the longest distance; on a tie, the
   shorter time. If no set has a distance, the longest time.
3. **0 kg sets logged by weight and reps:** the most reps. A set with a weight
   always beats a 0 kg set.
4. **8 weeks: whole weeks from Monday** (**Week** in `GLOSSARY.md`): the
   current week so far, plus the 8 full weeks before it. Reuses `startOfWeek`
   and `addWeeks`.

## Two additions

- **Mark deload workouts** (`deload: true`), taken from the workout's program
  link. Without it, a planned light week looks like lost strength.
- **Mark archived exercises** (`archived: true`), so their history counts but
  the planner can avoid choosing them.

## Shape

```ts
interface TrainingSummary {
  version: 1;
  exercises: {
    name: string;
    measure: SetMeasure;
    archived?: true;
    // plus the ExerciseAttributes that are set
    allTimeBests: BestSet[]; // empty when never done
    olderBests: BestSet[]; // one per month, or per year when condensed
  }[];
  recentWorkouts: {
    date: string; // local "YYYY-MM-DD"
    deload?: true;
    exercises: { name: string; sets: SummarySet[] }[];
  }[];
  programs: { programId: string; name: string; blocks: number[] }[];
}
```

- `SummarySet`: weightKg, reps, seconds, distanceM, rpe, warmup, repMin, repMax,
  targetRir; only the fields that are set. Same names as the program format, so
  the model reads and writes one vocabulary.
- `BestSet`: a period ("2025-03" or "2025") or a date, and the set's values.
- All-time bests cover the whole history. For weight and reps: the best
  Estimated 1RM and the heaviest set. For other measures: the one best set.
- Weights are always kilograms, unrounded, as stored.

## Rules

- Fields are copied one by one, never by spreading a record, so no note or
  instruction text can slip in. Workout and template names are free text and
  are left out too.
- Only finished workouts and complete sets. Warm-ups appear in the detailed
  weeks, marked, but are never a best.
- Every exercise in the library is listed; an archived one only if it has
  history.
- Imported blocks come from templates **and** from workouts' `source.program`,
  so a block whose templates were deleted keeps its number.

## Steps

- [x] Owner approves this plan (2026-12-31).
- [x] Test first: `src/lib/trainingSummary.ts`, choosing the best set for every
  measure (0 kg, warm-up, ties, distance missing).
- [x] Test first: the same file, `buildTrainingSummary(history, now)`: week
  boundary, active workout, incomplete sets, empty history, an exercise last
  done years ago, archived, deload, daylight-saving change.
- [x] Test first: private text. Put a marker in every note, instruction, link
  and workout name, and check that it is nowhere in the JSON.
- [x] Test first: the size steps above, each on its own, and "too large".
- [x] Test first: `src/db/trainingHistory.ts`, `readTrainingHistory`: one
  read-only transaction over the existing queries, including a deleted block.
- [x] Docs in the same PR: ADR-0032 (yearly bests over the limit, and the cost
  below), and the *month* line in #160.
- [x] Self-review, verify commands, PR, Claude review.

## Cost correction for ADR-0032

The ADR assumes 15,000 input tokens. With 5 years of history it is closer to
46,000 (assuming 2.5 characters a token). With Opus 5.6, before retries:

| Per month | ADR now | With 5 years of history |
| --- | --- | --- |
| One 4-week block | $0.46 | about $0.58 |
| Two 2-week blocks | $0.52, up to $0.92 | about $0.76, up to $1.16 |

A summary at the size limit would cost about $0.32 in input for each plan.

## Known limit

For an assisted exercise the logged weight may be help, not load, so "heaviest"
is not "best". The app's own progress charts have the same limit. Not changed
here.

## Review

Built as planned. Lint, typecheck, build and test pass (1499 passed, 2 skipped).
Leaking a set's note on purpose makes the private-text test fail.

One case the plan did not name: an exercise's measure can be changed after sets
were logged. A period with no set for the current measure then takes its best
from what those sets do hold, so no period vanishes.
