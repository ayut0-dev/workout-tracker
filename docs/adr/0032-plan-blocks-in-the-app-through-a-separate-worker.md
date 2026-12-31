# 0032. Plan training blocks in the app, through a separate worker

- Status: accepted
- Date: 2026-12-31
- Supersedes in part: ADR-0027 ("the app makes no model calls", and the
  copy and paste hand-off)
- Amends: ADR-0001 (records stay in IndexedDB, but a summary may leave the
  phone when the lifter asks for a plan)

## Context

ADR-0027 chose copy and paste between this app and an LLM app, and said to
revisit after one training block if that was too much work. The owner has
rejected it before it was built: planning a block must not need a second app.
So the app has to get the plan from a model itself.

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

1. Taps "Plan my next block" and may type a goal, such as days per week.
2. Sees what will be sent and that it goes to Anthropic, then taps Send.
3. Gets the plan in the existing program preview, and confirms or discards it.

Nothing is sent without that tap, and nothing is written before confirm.

### What is sent

- The summary ADR-0027 defined: exercises, recent finished workouts' sets, and
  the programs already imported; plus the typed goal. "Recent" is the last
  8 weeks, or less if that is over the size limit.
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
- **Spending is capped twice:** at most 5 plans a day, counted by the
  worker, and a monthly spend limit on an Anthropic workspace used only for this.

### The answer is untrusted

- The model answers in the program format (ADR-0019). The app checks it with
  `parseProgram` and `planProgramImport`, exactly like a file. Asking the API
  for structured output may help, but does not replace this: it cannot enforce
  number ranges or list lengths.
- An invalid or cut-off answer is reported and never partly imported. Trying
  again is a new tap, because it costs money again.

### What stays as it is

- Weights during a workout come from the Progression rule (ADR-0013): instant,
  offline and predictable.
- Importing a program file still works, and is the fallback when the worker or
  the API is unavailable.
- Everything except planning works offline.

### Model and cost

Start with Claude Opus 5.6 ($4 per million input tokens, $20 per million output
tokens), set in the worker's configuration. `programs/block-1.json`, four weeks
of five days, is about 30,000 characters without whitespace. Assuming 15,000
tokens in and 20,000 out, including thinking, a plan costs about $0.46, or
$0.23 with Claude Sonnet 5.6. These are estimates: measure real plans before
setting the monthly limit.

## Consequences

- "No data on servers" and "Free" in the README stop being fully true. They,
  the project map in `AGENTS.md`, and **Program** in `GLOSSARY.md` ("made
  outside the app") must change with the code that makes them untrue.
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
