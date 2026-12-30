# 0029. Finishing a workout keeps only the sets performed

- Status: accepted
- Date: 2026-12-29

## Context

A workout started from a template holds every planned set. ADR-0007 kept all of
them on finish, done or not, so History listed exercises and sets the lifter
skipped, and even a workout where nothing was done. Volume, records, Previous
and progression already ignore incomplete sets; History did not. Dropping sets
is a destructive write, an Escalation trigger in AGENTS.md. This replaces
ADR-0007's "Finish sets `endedAt`" point.

## Decision

- **`finishWorkout` deletes incomplete sets and exercises with no complete
  set**, renumbers the rest, and sets `endedAt`, in one transaction. Marking a
  set done is the only sign it was performed; typed values are not, because a
  template fills them in advance.
- **A workout with no complete set is not finished.** The write refuses
  (`no-complete-sets`) and leaves it active and unchanged.
- **The screen confirms before anything is lost**, since a set may have been
  done but not ticked: it says how many sets will be left out, or, with none
  done, offers to discard the workout. Cancelling changes nothing. When every
  set is done there is no question.
- **History rows count complete sets only** and omit exercises with none. This
  covers workouts finished before this change, whose stored sets are not
  touched: there is no migration and no schema change.

## Consequences

- What was planned but skipped is no longer recorded; the template (while it
  exists) is the only trace of it.
- An older workout's detail still shows its incomplete sets, unticked, where
  the lifter can tick or remove them. A set added while editing a past workout
  is likewise kept, but counts only once ticked.
