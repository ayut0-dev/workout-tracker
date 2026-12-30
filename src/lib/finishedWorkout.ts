import type { WorkoutDetail } from "../db";
import type { HistoryEntry } from "../db/history";
import type { Exercise, WeightUnit } from "../db/types";
import { resolveMeasure } from "../db/workoutLog";
import { summarizeWorkout } from "./history";
import { formatPreviousSet } from "./previousSets";

/** What the summary shows for one exercise of a workout just finished. */
export interface FinishedExercise {
	workoutExerciseId: string;
	name: string;
	/** "3 sets", or "2 of 3 sets" when some were not marked done. */
	setsText: string;
	/** Each complete set in order, e.g. "100 kg × 5"; a warm-up starts with "W". */
	completeSets: { id: string; text: string }[];
}

/** What pops up when a workout is finished. */
export interface FinishedWorkoutSummary {
	name: string;
	/** Undefined for a workout that has not ended. */
	durationMs: number | undefined;
	/** Volume of the whole workout, in kg. */
	volumeKg: number;
	completeSetCount: number;
	exercises: FinishedExercise[];
}

/**
 * Sums up a finished workout by what was done: unlike a History row, sets
 * never marked done are not counted as sets of the workout.
 */
export function summarizeFinishedWorkout(
	detail: WorkoutDetail,
	library: ReadonlyMap<string, Exercise>,
	unit: WeightUnit,
): FinishedWorkoutSummary {
	const entry: HistoryEntry = {
		workout: detail.workout,
		exercises: detail.exercises.map(({ workoutExercise, sets }) => ({
			workoutExercise,
			exercise: library.get(workoutExercise.exerciseId),
			sets,
		})),
	};
	const { durationMs, volumeKg } = summarizeWorkout(entry);
	const exercises = entry.exercises.map(
		({ workoutExercise, exercise, sets }): FinishedExercise => {
			const measure = resolveMeasure(exercise);
			const completeSets = sets
				.filter((set) => set.completedAt !== undefined)
				.map((set) => ({
					id: set.id,
					text: formatPreviousSet(set, unit, measure) ?? "–",
				}));
			return {
				workoutExerciseId: workoutExercise.id,
				name: exercise?.name ?? "Unknown exercise",
				setsText: describeSetCount(completeSets.length, sets.length),
				completeSets,
			};
		},
	);
	return {
		name: detail.workout.name,
		durationMs,
		volumeKg,
		completeSetCount: exercises.reduce(
			(total, exercise) => total + exercise.completeSets.length,
			0,
		),
		exercises,
	};
}

/** "3 sets" when every set is complete, else "2 of 3 sets". */
export function describeSetCount(complete: number, total = complete): string {
	const noun = total === 1 ? "set" : "sets";
	return complete === total
		? `${total} ${noun}`
		: `${complete} of ${total} ${noun}`;
}
