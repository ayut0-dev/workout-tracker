# 0031. Remove the bundled photos and pictograms

- Status: accepted
- Date: 2026-12-30
- Supersedes: ADR-0022 and ADR-0025
- Supersedes in part: ADR-0024 (what the instructions file holds, and which
  exercises get a video link) and ADR-0030 (the photos and bundled pictograms
  as fallback)

## Context

Every starter exercise has a 3D figure (ADR-0030), so the photos and the
included animation file were only a fallback for a phone that cannot draw it.
The owner asked to remove them. The photos' origin was also never verified
(ADR-0025).

The animation file was more than drawings: it was the only source of the
how-to text, muscles and other attributes of 14 starter exercises.

## Decision

- **The photos go**, with their table, view and credit. Photos were never
  stored on the phone, so nothing is left behind.
- **The included animation file goes**, with its import button.
- **Its text, muscles and attributes move to the included instructions
  file**, unchanged. An entry may now also state muscles, movement pattern,
  category and equipment, read and filled by the same code and rules as an
  animation file's `info`: only empty fields, never overwriting. The format
  version stays 1, since the app reads only its own file.
- **Importing one's own animation file stays**, for exercises without a
  figure.
- **Nothing stored is deleted.** Animations already imported stay on the phone
  and in backups. They show for an exercise without a figure, or where the
  figure cannot be drawn. No Dexie version or backup change.

## Consequences

- About 4 MB less to download and keep offline.
- A phone that cannot draw 3D shows a line saying so, unless an animation was
  imported before.
- A renamed starter exercise shows no picture, unless an animation was
  imported before.
- Video links no longer track which exercises lack a picture; the shipped
  links stay.
- The photos remain in public git history (ADR-0025).
