import type { ExerciseAnimation } from "../db/types";
import { findFigureName } from "./figure/figureNames";

/** A stored pictogram; needs no 3D. */
export type AnimationPicture = {
	kind: "animation";
	animation: ExerciseAnimation;
};

export type ExercisePicture =
	| AnimationPicture
	| {
			kind: "figure";
			figureName: string;
			/** Shown when the phone cannot draw the figure. */
			fallback: AnimationPicture | undefined;
	  };

/**
 * What to draw for an exercise: its 3D figure (ADR-0030), else the animation
 * the lifter imported for it. `animation` is `null` or `undefined` when it has
 * none or that is still unknown; a figure does not wait for it.
 */
export function findExercisePicture(
	name: string,
	animation: ExerciseAnimation | null | undefined,
): ExercisePicture | undefined {
	const stored: AnimationPicture | undefined = animation
		? { kind: "animation", animation }
		: undefined;
	const figureName = findFigureName(name);
	if (figureName === undefined) return stored;
	return { kind: "figure", figureName, fallback: stored };
}
