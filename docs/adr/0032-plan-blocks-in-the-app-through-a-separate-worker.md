# 0032. Plan training blocks in the app, through a separate worker

- Status: accepted
- Date: 2026-12-31
- Supersedes in part: ADR-0027 ("the app makes no model calls", the copy
  and paste hand-off, and a summary of recent workouts only)
- Amends: ADR-0001 (records stay in IndexedDB, but a summary may leave the
  phone when the lifter asks for a plan)

## Context

ADR-0027 chose copy and paste between this app and an LLM app, and said to
revisit after one training block if that was too much work. The owner has
rejected it before it was built: planning a block must not need a second app.
So the app has to get the plan from a model itself.

The owner also expects the plan to draw on the whole workout history and to
recommend weights. Today's Progression suggestion looks only at the last
workout of an exercise (ADR-0013, ADR-0017).

ADR-0027's objections still hold and have to be answered here: workout data
leaves the phone, each plan costs money, a key in the browser can be copied,
and `Origin` is not authentication (ADR-0003).

| Option | Second app | API key | Main problem |
| --- | --- | --- | --- |
| A. Copy and paste (ADR-0027) | Yes | None | Rejected by the owner |
| B. The app calls the API directly | No | On the phone | Anthropic advises against calling the API from browser code |
| C1. Add a route to the notification worker | No | Worker secret | Mixes workout data and a paid key into a worker that promises never to see workout data |
| C2. A separate planning worker | No | Worker secret | One more thing to deploy |

## Decision

**Option C2.** A new Cloudflare Worker, the planning worker, holds the API key
and calls Claude. The notification worker does not change.

### What the lifter does

1. Taps "Plan my next block", chooses 2 or 4 weeks (4 unless changed), and may
   type a goal, such as days per week.
2. Sees what will be sent and that it goes to Anthropic, then taps Send. The
   app gathers the history itself.
3. Gets the plan in the program preview, now with its weights, reps and sets,
   and confirms or discards it.

Nothing is sent without that tap, and nothing is written before confirm.

When the current block is nearly finished, the app shows a reminder to plan the
next one. It is a line in the app, not a push notification, and it never sends
anything by itself: the records are only on the phone, and a web app on iOS
cannot be relied on to wake up and send them.

### What the plan recommends

- **Weight, reps and sets for every exercise**, set once per block from the
  whole history, not before each workout.
- **Working sets logged by weight and reps carry a rep range**, not a single
  rep number, because the Progression rule needs a range to judge them.
- **An exercise with no history gets no invented weight.** The weight is left
  out for the lifter to fill in.

### What is sent

- **The whole history, in two levels of detail:** every complete set of the last
  8 weeks; and for all older finished workouts, each exercise's best set per
  month and its all-time bests. Sending every old set would cost more and add
  little.
- The summary may take at most 200,000 bytes of JSON. Over that, detail is given
  up in this order, stopping as soon as it fits: the detailed weeks are
  shortened one at a time, down to 4, and what drops out moves to the monthly
  bests; then monthly bests become yearly bests, oldest year first. Every
  exercise and every year trained stays. If it is still too large, no summary
  is made, rather than cutting something silently.
- Workouts done in a planned deload week and archived exercises are marked, so
  a light week does not look like lost strength and the plan can avoid
  exercises no longer used.
- Also the exercises, the programs already imported, the chosen length and the
  typed goal.
- The Body log, free-text notes, settings and animations are left out. Adding
  any of them needs an explicit choice by the lifter.
- The planning worker stores neither the summary nor the plan, and never logs
  them. Anthropic retains data under its own terms; Claude Opus 5.6 requires
  30-day retention.

### Who can use the worker

- **Access code:** a long random secret, set on the worker and typed once into
  the app. A request without it is refused before any model call. This is the
  authentication; the exact `Origin` check stays as a second filter only.
- **On the phone, the code is kept outside the Dexie stores** (in
  `localStorage`), so it is in no backup file and needs no schema change. It is
  never in the app bundle or the repository.
- **The worker is not a general proxy.** It accepts a size-limited summary and
  goal. The instructions, model and output limit are fixed in the worker.
- **Spending is capped twice:** at most 5 plans a day, counted by the worker,
  and a monthly spend limit on an Anthropic workspace used only for this.

### The answer is untrusted

- The model answers in the program format (ADR-0019). The app checks it with
  `parseProgram` and `planProgramImport`, exactly like a file. Asking the API
  for structured output may help, but does not replace this: it cannot enforce
  number ranges or list lengths.
- An invalid or cut-off answer is reported and never partly imported. Trying
  again is a new tap, because it costs money again.

### What stays as it is

- During the block, the Progression rule (ADR-0013) still suggests the next
  weight from the last workout: instant, offline and predictable. The plan's
  weights are the planned values it shows its suggestion beside (ADR-0017).
  Asking the model before every workout was considered and left out: it needs a
  connection at the gym, a wait each time, and more spending.
- Importing a program file still works, and is the fallback when the worker or
  the API is unavailable.
- Everything except planning works offline.

### Model and cost

Start with Claude Opus 5.6 ($4 per million input tokens, $20 per million output
tokens), set in the worker's configuration. `programs/block-1.json`, four weeks
of five days, is about 30,000 characters without whitespace. A summary of 5
years of history is estimated at 114,000 characters, about 46,000 tokens at 2.5
characters a token (#160; this replaces an earlier guess of 15,000). With
20,000 tokens out, including thinking, a plan costs about $0.58, or $0.29 with
Claude Sonnet 5.6. Per month with Opus 5.6, before retries:

- One 4-week block: about $0.58.
- Two 2-week blocks: about $0.76. The input is the same, but a plan half as
  long is assumed to need half the output (10,000 tokens), so about $0.38 each.
  If thinking does not shrink with the plan, this is up to $1.16.

A summary at the size limit costs about $0.32 in input for each plan.

These are estimates: measure real plans of both lengths before setting the
monthly limit.

## Consequences

- "No data on servers" and "Free" in the README stop being fully true. They,
  the project map in `AGENTS.md`, and **Program** in `GLOSSARY.md` ("made
  outside the app") must change with the code that makes them untrue.
- More data leaves the phone than ADR-0027 allowed: a condensed form of the
  whole workout history.
- The import preview lists only template names today, so it must also show the
  planned weights. Otherwise the lifter cannot check them before confirming.
- The owner needs a Claude Console account with API credits, and must deploy
  and look after a second worker.
- Anyone with the access code can spend up to the caps. The remedy is to
  replace the code on the worker and on the phone.
- Script running in the app's page could read the code, as it could already
  read the training records.
- Clearing site data, or moving to a new phone, means typing the code again.
- A plan may take minutes. If iOS suspends the app meanwhile, the answer can be
  lost and still be billed. The screen asks the lifter to keep the app open.
  Keeping the plan on the server to fetch later would avoid this, but stores
  training data there, so it is left out of the first version, to be
  revisited after real use.
- This is an Escalation change (`AGENTS.md`): the worker needs an independent
  review before it is deployed.

## Follow-up work

- Reuse the summary part of #160, drop its copy screen, and close #161.
- Split the work into one PR each: the summary, the planning worker, and the
  planning screen.
