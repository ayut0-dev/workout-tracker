/**
 * The exercises the 3D figure can perform. Each says where the hips are and
 * what the hands and feet hold on to; `solvePose` does the rest. Metres and
 * degrees; k runs 0 → 1 → 0 over a rep (-1 → 1 → -1 for a sway).
 *
 * Poses are written by hand from the shipped instructions, not measured from
 * video, so the owner checks each one before it ships (ADR-0030). Add the name
 * to `../figureNames.ts` too.
 */
import type { FigureExercise } from "../solve";
import { CONDITIONING_EXERCISES } from "./conditioning";
import { CORE_EXERCISES } from "./core";
import { LOWER_EXERCISES } from "./lower";
import { MACHINES_EXERCISES } from "./machines";
import { MOBILITY_EXERCISES } from "./mobility";
import { POLE_EXERCISES } from "./pole";
import { UPPER_EXERCISES } from "./upper";

export const FIGURE_EXERCISES: readonly FigureExercise[] = [
	...LOWER_EXERCISES,
	...UPPER_EXERCISES,
	...CORE_EXERCISES,
	...CONDITIONING_EXERCISES,
	...MACHINES_EXERCISES,
	...POLE_EXERCISES,
	...MOBILITY_EXERCISES,
];
