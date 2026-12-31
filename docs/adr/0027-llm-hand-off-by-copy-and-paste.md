# 0027. LLM hand-off by copy and paste, no model calls from the app

- Status: accepted; superseded in part by ADR-0032
- Date: 2026-12-27

> Superseded in part by [ADR-0032](0032-plan-blocks-in-the-app-through-a-separate-worker.md):
> the app now gets a plan from a model through a separate worker, so the copy
> and paste hand-off is not built. The summary covers the whole workout history,
> not only recent workouts. Leaving out the Body log, notes, settings and
> animations, and leaving weights during a workout to the Progression rule,
> still stand.

## Context

#102 asks whether the app should offer LLM suggestions for weights and for the
workout menu. Two parts exist already: the Progression rule suggests the next
weights offline (ADR-0013, ADR-0017), and a program an LLM wrote outside the
app is checked and imported as templates (ADR-0019). What is awkward is the
hand-off: the lifter exports the whole backup, explains the format to the LLM,
saves its answer as a file and picks that file.

Calling a model from the app would send workout data off the device, against
ADR-0001, and is billed per use, against "free to run". Three ways were
compared:

| Option | Workout data | API key | Cost |
| --- | --- | --- | --- |
| A. Copy and paste through an LLM app the lifter already uses | Leaves only when the lifter pastes it | None | No API charge |
| B. The app calls the API with the lifter's own key | Sent by the app | On the phone | Per use |
| C. The app calls a worker that holds the key | Sent by the app through a server | Worker secret | Per use |

## Decision

- **Option A.** The app makes no model calls. ADR-0001 stands unchanged, and
  so does the notification worker's trust boundary.
- **Copy out:** the app builds a text holding instructions, the program format
  (ADR-0019) and a summary of recent training. The lifter sees the text, then
  copies it.
- **The summary is not the backup.** It holds only what planning a block needs:
  exercises, recent finished workouts' sets, and the programs already
  imported. The Body log, free-text notes, settings and animations are left
  out. Including any of them later must be the lifter's explicit choice.
- **Paste in:** the program import also takes pasted text. It goes through the
  same checks, preview and confirm as a file (ADR-0019); nothing is written
  before confirm.
- **Weights during a workout stay with the Progression rule.** It is instant,
  works offline and is predictable. Questions such as what to do about a
  plateau can be put to the LLM as part of the hand-off.

### Why not B or C now

- **B:** Anthropic's documentation advises against calling its API from code
  that runs in a browser, because the key can be copied. Also, `exportBackup`
  writes the whole settings store, so a key kept there would end up in every
  backup file.
- **C:** the worker checks only `Origin`, which is not authentication
  (ADR-0003). A public proxy without real authentication and usage limits
  would let anyone spend the owner's credits.

## Consequences

- No schema change, no new dependency and no worker change.
- The lifter still switches apps and pastes twice per block.
- What happens to pasted data is governed by the LLM app the lifter chose, so
  the screen says that pasting shares it with that service.
- The LLM can return an invalid program. The import lists every problem, to be
  pasted back (ADR-0019).
- Revisit B or C after using this for one training block, if the hand-off is
  still too much work. Either needs a new ADR that amends ADR-0001.
- Follow-up issues: copy out (#160) and paste in (#161). They do not depend
  on each other.
