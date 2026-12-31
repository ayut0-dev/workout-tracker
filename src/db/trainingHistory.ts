import { type HistoryEntry, listWorkoutsStartedBetween } from "./history";
import { db, type WorkoutDB } from "./index";
import {
	type ImportedProgramBlock,
	listImportedProgramBlocks,
} from "./programImport";
import type { Exercise } from "./types";

/** The stored records the training summary is built from (#160, ADR-0032). */
export interface TrainingHistory {
	/** The whole library, archived exercises included, by name. */
	exercises: Exercise[];
	/** Every workout, oldest first, the active one included. */
	workouts: HistoryEntry[];
	/** The program blocks the stored templates belong to. */
	importedBlocks: ImportedProgramBlock[];
}

/**
 * Reads the whole training history in one read-only transaction, so its parts
 * agree with each other. The Body log, Settings and animations are not read:
 * they are not part of the summary (ADR-0032).
 */
export async function readTrainingHistory(
	database: WorkoutDB = db,
): Promise<TrainingHistory> {
	return database.transaction(
		"r",
		[
			database.exercises,
			database.workouts,
			database.workoutExercises,
			database.sets,
			database.templates,
		],
		async () => ({
			exercises: await database.exercises.orderBy("nameKey").toArray(),
			workouts: await listWorkoutsStartedBetween(
				Number.NEGATIVE_INFINITY,
				Number.POSITIVE_INFINITY,
				database,
			),
			importedBlocks: await listImportedProgramBlocks(database),
		}),
	);
}
