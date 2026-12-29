# 0028. Play an exercise's YouTube video in the workout card

- Status: accepted
- Date: 2026-12-29
- Supersedes in part: ADR-0020 ("a link is never fetched, embedded or
  previewed")

## Context

An exercise's instructions can link a video (ADR-0020), and the app ships 16
such links (ADR-0024). The link opens outside the app, which takes the lifter
away from the sets they are logging (#165). Until now the app has shown no
third-party content.

## Decision

- **Only YouTube links get a player**, in the open Instructions row of the
  workout card. Every other link stays a plain link. The YouTube link is also
  kept, for videos that cannot be embedded or when the player fails.
- **Nothing is requested before a tap** on "Watch video": no thumbnail, no
  preconnect and no YouTube script. Closing the row removes the player.
- **A plain iframe on `www.youtube-nocookie.com`.** Its address is built from a
  video ID that has YouTube's form, taken from an exact list of hosts, never
  from the stored URL. So an odd link in a backup cannot choose what is framed.
- **YouTube gets the app's origin as referrer**, because it refuses to play
  without one, and nothing else from the app. No workout data is sent.

## Consequences

- After a tap, YouTube and the other Google hosts its player uses see the
  phone's IP address, YouTube sees the app's origin, and the player may store
  data under its own origin.
- Moving an exercise up or down can restart its video, because browsers reload
  an iframe that moves in the page.
- Videos need a network and are never saved on the phone; offline, the player
  shows an error.
- An owner can turn embedding off for a video; the link then still works.
- No Dexie version, backup or worker change.
