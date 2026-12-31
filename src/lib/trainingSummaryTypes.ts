import type {
	ExerciseAttributes,
	MeasureField,
	PlannedTargets,
	SetMeasure,
} from "../db/types";

/**
 * The shape and size limit of the training summary (#160, ADR-0032), built by
 * `trainingSummary.ts`. In a file of their own, importing only record types,
 * so the planning worker can check requests against them without pulling in
 * the app's database code.
 */

/** The measurements of a set: weight in kg, unrounded, and distance in metres. */
export type SummarySetValues = Partial<Record<MeasureField, number>>;

/** A complete set of a recent workout; only the fields it has. */
export interface SummarySet extends SummarySetValues, PlannedTargets {
	rpe?: number;
	warmup?: true;
}

/** A best set and the local day it was done, "YYYY-MM-DD". */
export interface DatedBestSet extends SummarySetValues {
	date: string;
}

/** The best set of a local month, "YYYY-MM", or of a year, "YYYY". */
export interface PeriodBestSet extends SummarySetValues {
	period: string;
}

export interface SummaryExercise extends ExerciseAttributes {
	name: string;
	measure: SetMeasure;
	/** Its history counts, but the lifter no longer uses it. */
	archived?: true;
	/**
	 * Over the whole history, recent Weeks included; empty when never done.
	 * For weight and reps: the best Estimated 1RM, then the heaviest set when
	 * that is another set. For any other measure: the one best set.
	 */
	allTimeBests: DatedBestSet[];
	/** One per period trained before the recent Weeks, oldest first. */
	olderBests: PeriodBestSet[];
}

export interface SummaryWorkout {
	/** The local day it started, "YYYY-MM-DD". */
	date: string;
	/** Done in a planned deload week, so lighter on purpose. */
	deload?: true;
	exercises: { name: string; sets: SummarySet[] }[];
}

/** A program with every block number already used, in order. */
export interface SummaryProgram {
	programId: string;
	name: string;
	blocks: number[];
}

export interface TrainingSummary {
	version: 1;
	exercises: SummaryExercise[];
	/** Every finished workout of the recent Weeks, oldest first. */
	recentWorkouts: SummaryWorkout[];
	programs: SummaryProgram[];
}

export type TrainingSummaryResult =
	| { ok: true; summary: TrainingSummary }
	| { ok: false; reason: "too-large" };

/**
 * The most bytes of JSON a summary may take: room for 5 years of history with
 * plenty to spare, while capping what one plan costs (ADR-0032).
 */
export const MAX_SUMMARY_BYTES = 200_000;
