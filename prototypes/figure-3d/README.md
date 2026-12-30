# 3D exercise figures (prototype)

A posable 3D figure to replace the pictograms (ADR-0021, ADR-0022). Not wired into the app.

- `build-body.mjs` sculpts the body, its bone weights and muscle masks, and writes `body.js` (`node build-body.mjs`).
- `skeleton.js`, `figure.js`: rest skeleton and the solver. An exercise gives the hips, hands and feet; inverse kinematics does the rest.
- `exercises.js`: the exercises, about ten lines each. `equipment.js`: the equipment.
- `stage.js`, `index.html`: the viewer. three.js 0.180.0 comes from a CDN here; the app would bundle it.
- `check.mjs`: fails if a hand or foot slips, a joint sinks through the floor, or a joint jumps. Needs `three` to resolve.
- `current.js`: today's pictogram code and three of its animations, for the comparison.

Poses are written by hand from the shipped instructions, not measured from video.
