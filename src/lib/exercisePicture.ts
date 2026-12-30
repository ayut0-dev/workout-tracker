import type { ExerciseAnimation } from "../db/types";
import { findExercisePhotos } from "./exercisePhotos";
import { findFigureName } from "./figure/figureNames";

/** A picture that needs no 3D: a stored pictogram or bundled photos. */
export type FlatPicture =
	| { kind: "animation"; animation: ExerciseAnimation }
	| { kind: "photos"; paths: readonly string[] };

export type ExercisePicture =
	| FlatPicture
	| {
			kind: "figure";
			figureName: string;
			/** Shown when the phone cannot draw the figure. */
			fallback: FlatPicture | undefined;
	  };

/**
 * What to draw for an exercise: its 3D figure (ADR-0030), else its stored
 * animation, else the bundled photos (ADR-0025). `animation` is `null` when it
 * has none and `undefined` while that is still unknown, so photos do not flash
 * up before an animation loads. A figure does not wait for it.
 */
export function findExercisePicture(
	name: string,
	animation: ExerciseAnimation | null | undefined,
): ExercisePicture | undefined {
	const flat = findFlatPicture(name, animation);
	const figureName = findFigureName(name);
	if (figureName === undefined) return flat;
	return { kind: "figure", figureName, fallback: flat };
}

function findFlatPicture(
	name: string,
	animation: ExerciseAnimation | null | undefined,
): FlatPicture | undefined {
	if (animation === undefined) return undefined;
	if (animation !== null) return { kind: "animation", animation };
	const paths = findExercisePhotos(name);
	return paths && { kind: "photos", paths };
}
