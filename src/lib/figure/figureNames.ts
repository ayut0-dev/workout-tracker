import { normalizeExerciseName } from "../../db";

/**
 * Exercises that have a 3D figure (ADR-0030). Kept apart from the poses, so
 * asking whether an exercise has one does not load the 3D code; a test keeps
 * the two lists the same.
 */
export const FIGURE_NAMES: readonly string[] = [
	"Squat (Barbell)",
	"Bench Press (Barbell)",
	"Romanian Deadlift (Barbell)",
	"Lat Pulldown (Cable)",
	"Half-Kneeling Single-Arm Dumbbell Press",
	"Inverted Row",
	"Supine Windshield Wiper (Kettlebell + Roller)",
];

const nameByKey: ReadonlyMap<string, string> = new Map(
	FIGURE_NAMES.map((name) => [normalizeExerciseName(name), name]),
);

/** The figure's own name for an exercise, ignoring case and spacing. */
export function findFigureName(exerciseName: string): string | undefined {
	return nameByKey.get(normalizeExerciseName(exerciseName));
}
