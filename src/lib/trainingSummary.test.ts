import { afterAll, describe, expect, it } from "vitest";
import type { TrainingHistory } from "../db/trainingHistory";
import type {
	Exercise,
	ProgramLink,
	SetMeasure,
	WorkoutSet,
} from "../db/types";
import { buildTrainingSummary, findBestSet } from "./trainingSummary";

const DONE = new Date(2026, 10, 9, 13).getTime();

let nextId = 0;

/** A complete set with the given values. */
function buildSet(values: Partial<WorkoutSet> = {}): WorkoutSet {
	nextId += 1;
	return {
		id: `set-${nextId}`,
		workoutExerciseId: "we",
		order: 0,
		completedAt: DONE,
		...values,
	};
}

/** A set that was planned but never marked done. */
function buildIncompleteSet(values: Partial<WorkoutSet>): WorkoutSet {
	const { completedAt: _, ...set } = buildSet(values);
	return set;
}

describe("findBestSet", () => {
	const cases: {
		title: string;
		measure: SetMeasure;
		sets: Partial<WorkoutSet>[];
		best: number | undefined;
	}[] = [
		{
			title: "weight and reps: the highest Estimated 1RM, not the heaviest",
			measure: "weight-reps",
			// 100 × 1 is 100 kg; 90 × 6 is 108 kg.
			sets: [
				{ weightKg: 100, reps: 1 },
				{ weightKg: 90, reps: 6 },
			],
			best: 1,
		},
		{
			title: "weight and reps: more reps when the Estimated 1RM is capped",
			measure: "weight-reps",
			sets: [
				{ weightKg: 60, reps: 12 },
				{ weightKg: 60, reps: 15 },
			],
			best: 1,
		},
		{
			title: "weight and reps at 0 kg or no weight: the most reps",
			measure: "weight-reps",
			sets: [{ weightKg: 0, reps: 8 }, { reps: 14 }, { weightKg: 0, reps: 11 }],
			best: 1,
		},
		{
			title: "weight and reps: a set with a weight beats any 0 kg set",
			measure: "weight-reps",
			sets: [
				{ weightKg: 0, reps: 40 },
				{ weightKg: 2.5, reps: 3 },
			],
			best: 1,
		},
		{
			title: "reps: the most reps",
			measure: "reps",
			sets: [{ reps: 10 }, { reps: 12 }, { reps: 11 }],
			best: 1,
		},
		{
			title: "seconds: the longest time",
			measure: "seconds",
			sets: [{ seconds: 45 }, { seconds: 90 }, { seconds: 60 }],
			best: 1,
		},
		{
			title: "distance: the longest distance",
			measure: "distance",
			sets: [{ distanceM: 40 }, { distanceM: 60 }, { distanceM: 50 }],
			best: 1,
		},
		{
			title: "time and distance: the longest distance, however slow",
			measure: "time-distance",
			sets: [
				{ distanceM: 5000, seconds: 1500 },
				{ distanceM: 6000, seconds: 3600 },
			],
			best: 1,
		},
		{
			title: "time and distance: the shorter time on equal distance",
			measure: "time-distance",
			sets: [
				{ distanceM: 5000 },
				{ distanceM: 5000, seconds: 1600 },
				{ distanceM: 5000, seconds: 1500 },
			],
			best: 2,
		},
		{
			title: "time and distance: any distance beats none",
			measure: "time-distance",
			sets: [{ seconds: 7200 }, { distanceM: 1000, seconds: 400 }],
			best: 1,
		},
		{
			title: "time and distance: the longest time when no set has a distance",
			measure: "time-distance",
			sets: [{ seconds: 600 }, { seconds: 1800 }, { seconds: 1200 }],
			best: 1,
		},
		{
			title: "a tie: the earliest set",
			measure: "weight-reps",
			sets: [
				{ weightKg: 80, reps: 5 },
				{ weightKg: 80, reps: 5 },
			],
			best: 0,
		},
		{
			title: "a warm-up is never the best",
			measure: "weight-reps",
			sets: [
				{ weightKg: 200, reps: 5, warmup: true },
				{ weightKg: 80, reps: 5 },
			],
			best: 1,
		},
		{
			title: "nothing when no set recorded a value",
			measure: "weight-reps",
			sets: [{}, { weightKg: 80, reps: 0 }],
			best: undefined,
		},
	];

	it.each(cases)("$title", ({ measure, sets, best }) => {
		const built = sets.map(buildSet);
		expect(findBestSet(built, measure)).toBe(
			best === undefined ? undefined : built[best],
		);
	});

	it("leaves out incomplete sets", () => {
		const done = buildSet({ reps: 5 });
		expect(findBestSet([buildIncompleteSet({ reps: 50 }), done], "reps")).toBe(
			done,
		);
	});
});

// Local times, so the tests hold in any time zone. NOW is a Wednesday; its
// Week starts Monday 9 Nov 2026, and the 8 full Weeks before it on 14 Sep.
const NOW = new Date(2026, 10, 11, 12).getTime();
const buildTime = (year: number, month: number, day: number, hours = 10) =>
	new Date(year, month - 1, day, hours).getTime();

function buildExercise(name: string, values: Partial<Exercise> = {}): Exercise {
	return { id: name, name, nameKey: name.toLowerCase(), ...values };
}

const BENCH = buildExercise("Bench Press");

type Entry = TrainingHistory["workouts"][number];

/** A finished workout holding the given exercises and their sets. */
function buildEntry(
	startedAt: number,
	exercises: [Exercise, WorkoutSet[]][],
	workout: Partial<Entry["workout"]> = {},
): Entry {
	nextId += 1;
	const id = `workout-${nextId}`;
	return {
		workout: {
			id,
			name: "Workout",
			startedAt,
			endedAt: startedAt + 3_600_000,
			...workout,
		},
		exercises: exercises.map(([exercise, sets], order) => ({
			workoutExercise: {
				id: `${id}-${order}`,
				workoutId: id,
				exerciseId: exercise.id,
				order,
			},
			exercise,
			sets,
		})),
	};
}

function buildHistory(values: Partial<TrainingHistory>): TrainingHistory {
	return { exercises: [], workouts: [], importedBlocks: [], ...values };
}

/** Builds the summary, failing the test when it is too large. */
function summarize(
	history: Partial<TrainingHistory>,
	now = NOW,
	maxBytes?: number,
) {
	const result = buildTrainingSummary(buildHistory(history), now, maxBytes);
	if (!result.ok) throw new Error(result.reason);
	return result.summary;
}

const buildLink = (values: Partial<ProgramLink> = {}): ProgramLink => ({
	programId: "upper-lower",
	programName: "Upper Lower",
	block: 1,
	week: 1,
	...values,
});

describe("buildTrainingSummary", () => {
	it("is valid and empty for an empty history", () => {
		expect(summarize({})).toEqual({
			version: 1,
			exercises: [],
			recentWorkouts: [],
			programs: [],
		});
	});

	it("lists every library exercise with its measure and set attributes", () => {
		const row = buildExercise("Row", {
			measure: "time-distance",
			primaryMuscles: ["lats"],
			secondaryMuscles: ["biceps"],
			movementPattern: "horizontal-pull",
			category: "strength",
			equipment: "machine",
			restSeconds: 90,
		});
		expect(summarize({ exercises: [BENCH, row] }).exercises).toEqual([
			{
				name: "Bench Press",
				measure: "weight-reps",
				allTimeBests: [],
				olderBests: [],
			},
			{
				name: "Row",
				measure: "time-distance",
				primaryMuscles: ["lats"],
				secondaryMuscles: ["biceps"],
				movementPattern: "horizontal-pull",
				category: "strength",
				equipment: "machine",
				allTimeBests: [],
				olderBests: [],
			},
		]);
	});

	it("gives recent workouts in full, oldest first, with only the set fields", () => {
		const curl = buildExercise("Curl");
		const summary = summarize({
			exercises: [BENCH, curl],
			workouts: [
				buildEntry(buildTime(2026, 11, 10), [[curl, [buildSet({ reps: 9 })]]]),
				buildEntry(buildTime(2026, 11, 2), [
					[
						BENCH,
						[
							buildSet({ weightKg: 40, reps: 10, warmup: true }),
							buildSet({
								weightKg: 61.23,
								reps: 8,
								rpe: 8.5,
								repMin: 6,
								repMax: 10,
								targetRir: 2,
							}),
							buildSet({ seconds: 30, distanceM: 25 }),
							buildIncompleteSet({ weightKg: 70, reps: 8 }),
						],
					],
					[curl, [buildIncompleteSet({ weightKg: 10, reps: 8 })]],
				]),
			],
		});
		expect(summary.recentWorkouts).toEqual([
			{
				date: "2026-11-02",
				exercises: [
					{
						name: "Bench Press",
						sets: [
							{ weightKg: 40, reps: 10, warmup: true },
							{
								weightKg: 61.23,
								reps: 8,
								rpe: 8.5,
								repMin: 6,
								repMax: 10,
								targetRir: 2,
							},
							{ seconds: 30, distanceM: 25 },
						],
					},
				],
			},
			{
				date: "2026-11-10",
				exercises: [{ name: "Curl", sets: [{ reps: 9 }] }],
			},
		]);
	});

	it("keeps this Week and the 8 before it in full, and condenses older ones", () => {
		const sets = () => [buildSet({ weightKg: 80, reps: 5 })];
		const firstDetailed = new Date(2026, 8, 14).getTime();
		const summary = summarize({
			exercises: [BENCH],
			workouts: [
				buildEntry(firstDetailed - 1, [[BENCH, sets()]]),
				buildEntry(firstDetailed, [[BENCH, sets()]]),
			],
		});
		expect(summary.recentWorkouts.map((workout) => workout.date)).toEqual([
			"2026-09-14",
		]);
		expect(summary.exercises[0]?.olderBests).toEqual([
			{ period: "2026-09", weightKg: 80, reps: 5 },
		]);
	});

	it("leaves out the active workout, and workouts with no complete set", () => {
		const active = buildEntry(buildTime(2026, 11, 11), [
			[BENCH, [buildSet({ weightKg: 100, reps: 5 })]],
		]);
		delete active.workout.endedAt;
		const summary = summarize({
			exercises: [BENCH],
			workouts: [
				buildEntry(buildTime(2026, 11, 9), [
					[BENCH, [buildIncompleteSet({ weightKg: 90, reps: 5 })]],
				]),
				active,
			],
		});
		expect(summary.recentWorkouts).toEqual([]);
		expect(summary.exercises[0]?.allTimeBests).toEqual([]);
	});

	it("keeps an exercise last done years ago, with a best per month", () => {
		const summary = summarize({
			exercises: [BENCH],
			workouts: [
				buildEntry(buildTime(2021, 3, 5), [
					[
						BENCH,
						[
							buildSet({ weightKg: 200, reps: 5, warmup: true }),
							buildSet({ weightKg: 80, reps: 8, rpe: 9 }),
						],
					],
				]),
				buildEntry(buildTime(2021, 3, 20), [
					[BENCH, [buildSet({ weightKg: 85, reps: 8 })]],
				]),
				buildEntry(buildTime(2021, 4, 2), [
					[BENCH, [buildSet({ weightKg: 100, reps: 1 })]],
				]),
			],
		});
		expect(summary.recentWorkouts).toEqual([]);
		expect(summary.exercises).toEqual([
			{
				name: "Bench Press",
				measure: "weight-reps",
				// The best Estimated 1RM (107.7 kg), then the heaviest set.
				allTimeBests: [
					{ date: "2021-03-20", weightKg: 85, reps: 8 },
					{ date: "2021-04-02", weightKg: 100, reps: 1 },
				],
				olderBests: [
					{ period: "2021-03", weightKg: 85, reps: 8 },
					{ period: "2021-04", weightKg: 100, reps: 1 },
				],
			},
		]);
	});

	it("counts recent sets in the all-time bests, one set once", () => {
		const plank = buildExercise("Plank", { measure: "seconds" });
		const summary = summarize({
			exercises: [BENCH, plank],
			workouts: [
				buildEntry(buildTime(2020, 1, 6), [
					[BENCH, [buildSet({ weightKg: 60, reps: 5 })]],
					[plank, [buildSet({ seconds: 120 })]],
				]),
				buildEntry(buildTime(2026, 11, 10), [
					[BENCH, [buildSet({ weightKg: 90, reps: 5 })]],
					[plank, [buildSet({ seconds: 60 })]],
				]),
			],
		});
		expect(summary.exercises.map((e) => e.allTimeBests)).toEqual([
			[{ date: "2026-11-10", weightKg: 90, reps: 5 }],
			[{ date: "2020-01-06", seconds: 120 }],
		]);
	});

	it("still gives a best for months logged before the measure was changed", () => {
		const hang = buildExercise("Hang", { measure: "seconds" });
		const summary = summarize({
			exercises: [hang],
			workouts: [
				buildEntry(buildTime(2024, 1, 6), [[hang, [buildSet({ reps: 12 })]]]),
				buildEntry(buildTime(2024, 2, 6), [
					[hang, [buildSet({ seconds: 40 })]],
				]),
			],
		});
		expect(summary.exercises[0]?.olderBests).toEqual([
			{ period: "2024-01", reps: 12 },
			{ period: "2024-02", seconds: 40 },
		]);
	});

	it("marks archived exercises, and lists them only with history", () => {
		const old = buildExercise("Old", { archivedAt: 1 });
		const unused = buildExercise("Unused", { archivedAt: 1 });
		const planned = buildExercise("Planned", { archivedAt: 1 });
		const summary = summarize({
			exercises: [old, unused, planned],
			workouts: [
				buildEntry(buildTime(2025, 1, 6), [
					[old, [buildSet({ reps: 5 })]],
					[planned, [buildIncompleteSet({ reps: 5 })]],
				]),
			],
		});
		expect(summary.exercises).toMatchObject([{ name: "Old", archived: true }]);
	});

	it("marks workouts of a planned deload week", () => {
		const sets = () => [buildSet({ weightKg: 50, reps: 5 })];
		const buildSource = (program: ProgramLink) => ({
			source: { templateId: "t", templateName: "T", program },
		});
		const summary = summarize({
			exercises: [BENCH],
			workouts: [
				buildEntry(
					buildTime(2026, 11, 2),
					[[BENCH, sets()]],
					buildSource(buildLink({ week: 3 })),
				),
				buildEntry(
					buildTime(2026, 11, 9),
					[[BENCH, sets()]],
					buildSource(buildLink({ week: 4, deload: true })),
				),
			],
		});
		expect(summary.recentWorkouts.map((workout) => workout.deload)).toEqual([
			undefined,
			true,
		]);
	});

	it("lists blocks from templates and from workouts, the active one too", () => {
		const buildSourced = (startedAt: number, program: ProgramLink) =>
			buildEntry(startedAt, [], {
				source: { templateId: "t", templateName: "T", program },
			});
		const active = buildSourced(
			buildTime(2026, 11, 11),
			buildLink({ block: 4 }),
		);
		delete active.workout.endedAt;
		const summary = summarize({
			importedBlocks: [
				{
					programId: "upper-lower",
					programName: "Upper Lower",
					block: 3,
					templateCount: 8,
				},
			],
			workouts: [
				// The same program: ids ignore case and spacing, as the import does.
				buildSourced(
					buildTime(2025, 1, 6),
					buildLink({ programId: " Upper-Lower" }),
				),
				buildSourced(buildTime(2026, 9, 1), buildLink({ block: 3 })),
				buildSourced(
					buildTime(2024, 1, 6),
					buildLink({ programId: "strength", programName: "Strength" }),
				),
				active,
			],
		});
		expect(summary.programs).toEqual([
			{ programId: "upper-lower", name: "Upper Lower", blocks: [1, 3, 4] },
			{ programId: "strength", name: "Strength", blocks: [1] },
		]);
	});
});

// Node re-reads TZ when it is assigned; the project has no Node typings.
function getNodeEnv(): { TZ?: string } {
	const node: unknown = Reflect.get(globalThis, "process");
	const env = typeof node === "object" ? Reflect.get(node ?? {}, "env") : null;
	if (typeof env !== "object" || env === null) {
		throw new Error("These tests need Node's process.env to set TZ.");
	}
	return env;
}

describe("buildTrainingSummary across a daylight-saving change", () => {
	const env = getNodeEnv();
	const originalTz = env.TZ;
	afterAll(() => {
		if (originalTz === undefined) delete env.TZ;
		else env.TZ = originalTz;
	});

	it("starts the detailed weeks at local midnight, not 56 × 24 hours back", () => {
		// New York leaves daylight saving on 1 Nov 2026, inside the 8 weeks.
		env.TZ = "America/New_York";
		expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(
			"America/New_York",
		);
		const summary = summarize(
			{
				exercises: [BENCH],
				workouts: [
					buildEntry(new Date(2026, 8, 13, 23, 30).getTime(), [
						[BENCH, [buildSet({ reps: 1 })]],
					]),
					buildEntry(new Date(2026, 8, 14, 0, 30).getTime(), [
						[BENCH, [buildSet({ reps: 2 })]],
					]),
				],
			},
			new Date(2026, 10, 11, 12).getTime(),
		);
		expect(summary.recentWorkouts).toEqual([
			{
				date: "2026-09-14",
				exercises: [{ name: "Bench Press", sets: [{ reps: 2 }] }],
			},
		]);
		expect(summary.exercises[0]?.olderBests).toEqual([
			{ period: "2026-09", reps: 1 },
		]);
	});
});

describe("private text in the training summary", () => {
	it("leaves out notes, instructions, links, and workout and template names", () => {
		const secret = "PRIVATE";
		const bench = buildExercise("Bench Press", {
			instructions: secret,
			instructionsUrl: `https://example.com/${secret}`,
		});
		const buildNoted = (startedAt: number) => {
			const entry = buildEntry(
				startedAt,
				[[bench, [buildSet({ weightKg: 80, reps: 5, notes: secret })]]],
				{
					name: secret,
					notes: secret,
					source: {
						templateId: secret,
						templateName: secret,
						program: buildLink({ day: secret }),
					},
				},
			);
			for (const { workoutExercise } of entry.exercises) {
				workoutExercise.notes = secret;
			}
			return entry;
		};
		const summary = summarize({
			exercises: [bench],
			workouts: [
				buildNoted(buildTime(2024, 1, 6)),
				buildNoted(buildTime(2026, 11, 9)),
			],
		});
		// Both levels of detail are there, so the text had a way in.
		expect(summary.recentWorkouts).toHaveLength(1);
		expect(summary.exercises[0]?.olderBests).toHaveLength(1);
		expect(JSON.stringify(summary)).not.toContain(secret);
	});
});

describe("the training summary's size limit", () => {
	const measureBytes = (value: unknown) =>
		new TextEncoder().encode(JSON.stringify(value)).length;

	/** A workout of ten equal sets, so its details outweigh one best set. */
	const buildBenchDay = (startedAt: number) =>
		buildEntry(startedAt, [
			[
				BENCH,
				Array.from({ length: 10 }, () => buildSet({ weightKg: 80, reps: 5 })),
			],
		]);

	it("gives up detail step by step, only as much as needed, then refuses", () => {
		const history = buildHistory({
			exercises: [BENCH],
			workouts: [
				buildBenchDay(buildTime(2023, 1, 9)),
				buildBenchDay(buildTime(2023, 2, 6)),
				buildBenchDay(buildTime(2024, 5, 6)),
				buildBenchDay(buildTime(2024, 6, 3)),
				// One in every detailed Week: 14 Sep to 9 Nov 2026.
				...Array.from({ length: 9 }, (_, week) =>
					buildBenchDay(new Date(2026, 8, 14 + week * 7, 10).getTime()),
				),
			],
		});
		const steps: string[] = [];
		let maxBytes = Number.POSITIVE_INFINITY;
		let result = buildTrainingSummary(history, NOW, maxBytes);
		while (result.ok) {
			const { summary } = result;
			expect(measureBytes(summary)).toBeLessThanOrEqual(maxBytes);
			const periods = summary.exercises[0]?.olderBests.map((b) => b.period);
			steps.push(`${summary.recentWorkouts[0]?.date} | ${periods?.join(" ")}`);
			maxBytes = measureBytes(summary) - 1;
			result = buildTrainingSummary(history, NOW, maxBytes);
		}
		expect(steps).toEqual([
			"2026-09-14 | 2023-01 2023-02 2024-05 2024-06",
			"2026-09-21 | 2023-01 2023-02 2024-05 2024-06 2026-09",
			"2026-09-28 | 2023-01 2023-02 2024-05 2024-06 2026-09",
			"2026-10-05 | 2023-01 2023-02 2024-05 2024-06 2026-09",
			"2026-10-12 | 2023-01 2023-02 2024-05 2024-06 2026-09 2026-10",
			"2026-10-12 | 2023 2024-05 2024-06 2026-09 2026-10",
			"2026-10-12 | 2023 2024 2026-09 2026-10",
			"2026-10-12 | 2023 2024 2026",
		]);
		expect(result).toEqual({ ok: false, reason: "too-large" });
	});

	it("keeps the best set of the whole year when months are condensed", () => {
		const build = (month: number, weightKg: number) =>
			buildEntry(buildTime(2023, month, 9), [
				[BENCH, [buildSet({ weightKg, reps: 5 })]],
			]);
		const history = {
			exercises: [BENCH],
			workouts: [build(1, 80), build(2, 95), build(3, 90)],
		};
		const full = summarize(history);
		const condensed = summarize(history, NOW, measureBytes(full) - 1);
		expect(condensed.exercises[0]?.olderBests).toEqual([
			{ period: "2023", weightKg: 95, reps: 5 },
		]);
	});

	it("counts bytes, not characters", () => {
		const history = buildHistory({
			exercises: [buildExercise("ベンチプレス")],
		});
		const summary = summarize(history);
		const characters = JSON.stringify(summary).length;
		expect(buildTrainingSummary(history, NOW, characters).ok).toBe(false);
		expect(buildTrainingSummary(history, NOW, measureBytes(summary)).ok).toBe(
			true,
		);
	});

	it("fits a very long history, with every exercise in every year trained", () => {
		const exercises = Array.from({ length: 40 }, (_, i) =>
			buildExercise(`Exercise number ${i}`),
		);
		const workouts: Entry[] = [];
		for (let time = buildTime(2012, 1, 2); time < NOW; time += 3 * 86_400_000) {
			const half = workouts.length % 2 === 0 ? 0 : 20;
			workouts.push(
				buildEntry(
					time,
					exercises
						.slice(half, half + 20)
						.map((exercise) => [
							exercise,
							[buildSet({ weightKg: 82.5, reps: 8 })],
						]),
				),
			);
		}
		const history = { exercises, workouts };
		expect(
			measureBytes(summarize(history, NOW, Number.POSITIVE_INFINITY)),
		).toBeGreaterThan(200_000);
		const summary = summarize(history);
		expect(measureBytes(summary)).toBeLessThanOrEqual(200_000);
		const expectedYears = Array.from({ length: 15 }, (_, i) => `${2012 + i}`);
		expect(summary.exercises).toHaveLength(40);
		for (const { olderBests } of summary.exercises) {
			const years = new Set(olderBests.map((b) => b.period.slice(0, 4)));
			expect([...years]).toEqual(expectedYears);
		}
	});
});
