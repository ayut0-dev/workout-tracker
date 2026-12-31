import { MEASURE_FIELDS } from "../db/constants";
import type { HistoryEntry } from "../db/history";
import { buildProgramKey } from "../db/programImport";
import type { TrainingHistory } from "../db/trainingHistory";
import {
	type Exercise,
	type ExerciseAttributes,
	type MeasureField,
	PLANNED_TARGET_FIELDS,
	type PlannedTargets,
	type SetMeasure,
	type WorkoutSet,
} from "../db/types";
import { resolveMeasure } from "../db/workoutLog";
import { formatLocalDay } from "./bodyLog";
import { estimateOneRepMax, isWorkingSet } from "./metrics";
import { addWeeks, startOfWeek } from "./weeklySets";

/**
 * The training summary (#160, ADR-0032): the whole workout history, small
 * enough to send to a model that plans the next training block. Recent Weeks
 * are given set by set, older ones as each exercise's best sets. Pure; the
 * records come from `readTrainingHistory` (src/db/trainingHistory.ts).
 *
 * Records are copied field by field, never spread, so free text (notes,
 * instructions, workout and template names) cannot slip in.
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

/**
 * Full Weeks given set by set, besides the current one so far. Shortened
 * towards the minimum when the summary is over its size limit.
 */
const DETAILED_WEEKS = 8;
const MIN_DETAILED_WEEKS = 4;

/** How much detail a summary gives. */
interface DetailLevel {
	/** Workouts from this time on are given set by set. */
	detailedFrom: number;
	/** Years up to this one ("YYYY") get one best set, not one per month. */
	yearlyThrough?: string;
}

/**
 * How good a set is: numbers compared left to right, the first difference
 * deciding. Undefined when the set recorded nothing the ranking can use.
 */
type SetRank = readonly number[] | undefined;

/** A recorded amount above zero; undefined for none. */
function readPositive(value: number | undefined): number | undefined {
	return value !== undefined && value > 0 ? value : undefined;
}

/**
 * Ranks a set by its measure. For weight and reps a 0 kg set has no Estimated
 * 1RM, so it ranks by reps, below every set with a weight. The reps also
 * separate sets whose Estimated 1RM is capped at the same value.
 */
function rankSet(set: WorkoutSet, measure: SetMeasure): SetRank {
	const reps = readPositive(set.reps);
	const seconds = readPositive(set.seconds);
	const distanceM = readPositive(set.distanceM);
	switch (measure) {
		case "weight-reps":
			return reps ? [estimateOneRepMax(set) ?? 0, reps] : undefined;
		case "reps":
			return reps ? [reps] : undefined;
		case "seconds":
			return seconds ? [seconds] : undefined;
		case "distance":
			return distanceM ? [distanceM] : undefined;
		case "time-distance":
			// Equal distances: the shorter time, and any time before none.
			if (distanceM) return [distanceM, -(seconds ?? Number.POSITIVE_INFINITY)];
			return seconds ? [0, seconds] : undefined;
	}
}

function isHigherRank(a: readonly number[], b: readonly number[]): boolean {
	for (const [i, value] of a.entries()) {
		const other = b[i] ?? 0;
		if (value !== other) return value > other;
	}
	return false;
}

/** The highest-ranked complete working set; the first one on a tie. */
function findTopSet(
	sets: readonly WorkoutSet[],
	readRank: (set: WorkoutSet) => SetRank,
): WorkoutSet | undefined {
	let top: { set: WorkoutSet; rank: readonly number[] } | undefined;
	for (const set of sets) {
		const rank = isWorkingSet(set) ? readRank(set) : undefined;
		if (rank && (!top || isHigherRank(rank, top.rank))) top = { set, rank };
	}
	return top?.set;
}

/**
 * The best set for a measure, given oldest first: the highest Estimated 1RM
 * for weight and reps (the most reps when every set is at 0 kg), otherwise
 * the most reps, the longest time or the longest distance. Time and distance
 * go by distance, then the shorter time; by the longest time when no set has
 * a distance. Undefined when no complete working set recorded a value.
 */
export function findBestSet(
	sets: readonly WorkoutSet[],
	measure: SetMeasure,
): WorkoutSet | undefined {
	return findTopSet(sets, (set) => rankSet(set, measure));
}

/** The heaviest set; more reps on equal weight. */
function findHeaviestSet(sets: readonly WorkoutSet[]): WorkoutSet | undefined {
	return findTopSet(sets, (set) => {
		const weightKg = readPositive(set.weightKg);
		const reps = readPositive(set.reps);
		return weightKg && reps ? [weightKg, reps] : undefined;
	});
}

/**
 * The measure to judge sets by: the exercise's own, unless none of the sets
 * recorded it. That happens when the measure was changed after they were
 * logged (the old values are kept); then one that fits what they do hold, so
 * the period does not vanish. These two between them read every field.
 */
function findUsableMeasure(
	sets: readonly WorkoutSet[],
	measure: SetMeasure,
): SetMeasure | undefined {
	const candidates: SetMeasure[] = [measure, "weight-reps", "time-distance"];
	return candidates.find((candidate) => findBestSet(sets, candidate));
}

/** The set's values that its measure shows. */
function copyMeasured(set: WorkoutSet, measure: SetMeasure): SummarySetValues {
	const values: SummarySetValues = {};
	for (const field of MEASURE_FIELDS[measure]) {
		const value = set[field];
		if (value !== undefined) values[field] = value;
	}
	return values;
}

function copySet(set: WorkoutSet): SummarySet {
	const copy: SummarySet = {};
	if (set.weightKg !== undefined) copy.weightKg = set.weightKg;
	if (set.reps !== undefined) copy.reps = set.reps;
	if (set.seconds !== undefined) copy.seconds = set.seconds;
	if (set.distanceM !== undefined) copy.distanceM = set.distanceM;
	if (set.rpe !== undefined) copy.rpe = set.rpe;
	if (set.warmup) copy.warmup = true;
	for (const field of PLANNED_TARGET_FIELDS) {
		const value = set[field];
		if (value !== undefined) copy[field] = value;
	}
	return copy;
}

/** An exercise's complete sets of one workout, warm-ups included. */
interface LoggedSets {
	startedAt: number;
	/** The local day the workout started, "YYYY-MM-DD". */
	day: string;
	sets: WorkoutSet[];
}

/** Finished workouts, oldest first. */
function listFinishedWorkouts(history: TrainingHistory): HistoryEntry[] {
	return history.workouts
		.filter(({ workout }) => workout.endedAt !== undefined)
		.sort((a, b) => a.workout.startedAt - b.workout.startedAt);
}

/** Every exercise's complete sets by exercise id, oldest first. */
function groupSetsByExercise(
	workouts: readonly HistoryEntry[],
): Map<string, LoggedSets[]> {
	const byExercise = new Map<string, LoggedSets[]>();
	for (const { workout, exercises } of workouts) {
		const day = formatLocalDay(workout.startedAt);
		for (const { workoutExercise, sets } of exercises) {
			const complete = sets.filter((set) => set.completedAt !== undefined);
			if (complete.length === 0) continue;
			const logged = byExercise.get(workoutExercise.exerciseId) ?? [];
			logged.push({ startedAt: workout.startedAt, day, sets: complete });
			byExercise.set(workoutExercise.exerciseId, logged);
		}
	}
	return byExercise;
}

function listAllTimeBests(
	logged: readonly LoggedSets[],
	ownMeasure: SetMeasure,
): DatedBestSet[] {
	const sets = logged.flatMap((entry) => entry.sets);
	const measure = findUsableMeasure(sets, ownMeasure);
	if (measure === undefined) return [];
	const bests = new Set([findBestSet(sets, measure)]);
	if (measure === "weight-reps") bests.add(findHeaviestSet(sets));
	return [...bests].flatMap((set) => {
		const entry = logged.find(({ sets }) => set && sets.includes(set));
		return set && entry
			? [{ date: entry.day, ...copyMeasured(set, measure) }]
			: [];
	});
}

/** The local month of a "YYYY-MM-DD" day, "YYYY-MM". */
function readMonth(day: string): string {
	return day.slice(0, "YYYY-MM".length);
}

/** The local year of a "YYYY-MM-DD" day, "YYYY". */
function readYear(day: string): string {
	return day.slice(0, "YYYY".length);
}

/** The best set of every period trained before the detailed Weeks. */
function listOlderBests(
	logged: readonly LoggedSets[],
	ownMeasure: SetMeasure,
	{ detailedFrom, yearlyThrough }: DetailLevel,
): PeriodBestSet[] {
	const byPeriod = new Map<string, WorkoutSet[]>();
	for (const { startedAt, day, sets } of logged) {
		if (startedAt >= detailedFrom) continue;
		const year = readYear(day);
		const isYearly = yearlyThrough !== undefined && year <= yearlyThrough;
		const period = isYearly ? year : readMonth(day);
		byPeriod.set(period, [...(byPeriod.get(period) ?? []), ...sets]);
	}
	return [...byPeriod].flatMap(([period, sets]) => {
		const measure = findUsableMeasure(sets, ownMeasure);
		const best = measure && findBestSet(sets, measure);
		return best ? [{ period, ...copyMeasured(best, measure) }] : [];
	});
}

function summarizeExercise(
	exercise: Exercise,
	logged: readonly LoggedSets[],
	level: DetailLevel,
): SummaryExercise {
	const measure = resolveMeasure(exercise);
	const summary: SummaryExercise = {
		name: exercise.name,
		measure,
		allTimeBests: listAllTimeBests(logged, measure),
		olderBests: listOlderBests(logged, measure, level),
	};
	if (exercise.archivedAt !== undefined) summary.archived = true;
	if (exercise.primaryMuscles) {
		summary.primaryMuscles = [...exercise.primaryMuscles];
	}
	if (exercise.secondaryMuscles) {
		summary.secondaryMuscles = [...exercise.secondaryMuscles];
	}
	if (exercise.movementPattern) {
		summary.movementPattern = exercise.movementPattern;
	}
	if (exercise.category) summary.category = exercise.category;
	if (exercise.equipment) summary.equipment = exercise.equipment;
	return summary;
}

/** The workout set by set; undefined when no set of it was completed. */
function summarizeRecentWorkout(
	entry: HistoryEntry,
): SummaryWorkout | undefined {
	const exercises = entry.exercises.flatMap(({ exercise, sets }) => {
		const complete = sets.filter((set) => set.completedAt !== undefined);
		// An exercise with history is archived, never deleted (removeExercise).
		if (!exercise || complete.length === 0) return [];
		return [{ name: exercise.name, sets: complete.map(copySet) }];
	});
	if (exercises.length === 0) return undefined;
	const summary: SummaryWorkout = {
		date: formatLocalDay(entry.workout.startedAt),
		exercises,
	};
	if (entry.workout.source?.program?.deload) summary.deload = true;
	return summary;
}

/**
 * Every program block already used. Templates alone are not enough: a block
 * whose templates were deleted is known only from the workouts done from it.
 * The active workout counts too, so its block is not planned again.
 */
function listPrograms(history: TrainingHistory): SummaryProgram[] {
	const links = [
		...history.importedBlocks,
		...history.workouts.flatMap(({ workout }) => workout.source?.program ?? []),
	];
	const programs = new Map<string, SummaryProgram>();
	for (const { programId, programName, block } of links) {
		const key = buildProgramKey(programId);
		const program = programs.get(key);
		if (!program) {
			programs.set(key, { programId, name: programName, blocks: [block] });
		} else if (!program.blocks.includes(block)) {
			program.blocks.push(block);
		}
	}
	for (const { blocks } of programs.values()) blocks.sort((a, b) => a - b);
	return [...programs.values()];
}

/**
 * The levels of detail to try, most detailed first: fewer detailed Weeks, one
 * at a time, then yearly instead of monthly bests, oldest year first. What
 * leaves the detailed Weeks moves to the older bests, so every exercise and
 * every year trained stays.
 */
function listDetailLevels(
	finished: readonly HistoryEntry[],
	now: number,
): DetailLevel[] {
	const thisWeek = startOfWeek(now);
	const levels: DetailLevel[] = [];
	for (let weeks = DETAILED_WEEKS; weeks >= MIN_DETAILED_WEEKS; weeks--) {
		levels.push({ detailedFrom: addWeeks(thisWeek, -weeks) });
	}
	const detailedFrom = addWeeks(thisWeek, -MIN_DETAILED_WEEKS);
	const olderYears = new Set(
		finished
			.filter(({ workout }) => workout.startedAt < detailedFrom)
			.map(({ workout }) => readYear(formatLocalDay(workout.startedAt))),
	);
	for (const yearlyThrough of olderYears) {
		levels.push({ detailedFrom, yearlyThrough });
	}
	return levels;
}

function countJsonBytes(value: unknown): number {
	return new TextEncoder().encode(JSON.stringify(value)).length;
}

/**
 * Builds the training summary of a history as of `now`, in at most
 * `maxBytes` of JSON. It gives up only as much detail as it must; when the
 * least detail is still too large it says so, rather than leaving out
 * exercises or years unnoticed.
 */
export function buildTrainingSummary(
	history: TrainingHistory,
	now: number,
	maxBytes = MAX_SUMMARY_BYTES,
): TrainingSummaryResult {
	const finished = listFinishedWorkouts(history);
	const setsByExercise = groupSetsByExercise(finished);
	const listed = history.exercises.filter(
		({ id, archivedAt }) => archivedAt === undefined || setsByExercise.has(id),
	);
	const programs = listPrograms(history);
	for (const level of listDetailLevels(finished, now)) {
		const summary: TrainingSummary = {
			version: 1,
			exercises: listed.map((exercise) =>
				summarizeExercise(
					exercise,
					setsByExercise.get(exercise.id) ?? [],
					level,
				),
			),
			recentWorkouts: finished
				.filter(({ workout }) => workout.startedAt >= level.detailedFrom)
				.flatMap((entry) => summarizeRecentWorkout(entry) ?? []),
			programs,
		};
		if (countJsonBytes(summary) <= maxBytes) return { ok: true, summary };
	}
	return { ok: false, reason: "too-large" };
}
