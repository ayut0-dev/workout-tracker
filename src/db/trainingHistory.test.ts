import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildTrainingSummary } from "../lib/trainingSummary";
import { saveBodyEntry } from "./bodyLog";
import { saveSettings, WorkoutDB } from "./index";
import { deleteProgramBlock } from "./programImport";
import { readTrainingHistory } from "./trainingHistory";
import type { ProgramLink } from "./types";

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 11, 12).getTime();

const LINK: ProgramLink = {
	programId: "upper-lower",
	programName: "Upper Lower",
	block: 1,
	week: 1,
};

let database: WorkoutDB;

beforeEach(async () => {
	database = new WorkoutDB(`test-${crypto.randomUUID()}`);
	await database.open();
	await database.exercises.bulkAdd([
		{ id: "squat", name: "Squat", nameKey: "squat" },
		{ id: "bench", name: "Bench Press", nameKey: "bench press", archivedAt: 1 },
	]);
});

afterEach(async () => {
	await database.delete();
});

/** Stores a workout with one complete bench set, finished unless active. */
async function addWorkout(
	id: string,
	startedAt: number,
	options: { active?: boolean; program?: ProgramLink } = {},
): Promise<void> {
	await database.workouts.add({
		id,
		name: id,
		startedAt,
		...(options.active ? {} : { endedAt: startedAt + 1 }),
		...(options.program && {
			source: {
				templateId: "t",
				templateName: "T",
				program: options.program,
			},
		}),
	});
	await database.workoutExercises.add({
		id: `${id}-we`,
		workoutId: id,
		exerciseId: "bench",
		order: 0,
	});
	await database.sets.add({
		id: `${id}-set`,
		workoutExerciseId: `${id}-we`,
		order: 0,
		weightKg: 80,
		reps: 5,
		completedAt: startedAt,
	});
}

describe("readTrainingHistory", () => {
	it("is empty lists for an empty database", async () => {
		await database.exercises.clear();
		expect(await readTrainingHistory(database)).toEqual({
			exercises: [],
			workouts: [],
			importedBlocks: [],
		});
	});

	it("reads every workout, oldest first, with its exercises and sets", async () => {
		await addWorkout("new", NOW - DAY);
		await addWorkout("old", NOW - 4000 * DAY);
		await addWorkout("active", NOW, { active: true });
		const { workouts } = await readTrainingHistory(database);
		expect(workouts.map(({ workout }) => workout.id)).toEqual([
			"old",
			"new",
			"active",
		]);
		expect(workouts[0]?.exercises).toMatchObject([
			{ exercise: { name: "Bench Press" }, sets: [{ id: "old-set" }] },
		]);
	});

	it("reads the whole library by name, archived exercises included", async () => {
		const { exercises } = await readTrainingHistory(database);
		expect(exercises.map(({ name }) => name)).toEqual(["Bench Press", "Squat"]);
	});

	it("still tells a block's number after its templates were deleted", async () => {
		await database.templates.bulkAdd([
			{ id: "t1", name: "T1", exercises: [], program: LINK },
			{ id: "t2", name: "T2", exercises: [], program: { ...LINK, block: 2 } },
		]);
		await addWorkout("done", NOW - DAY, { program: LINK });
		await deleteProgramBlock(LINK.programId, 1, database);
		const history = await readTrainingHistory(database);
		expect(history.importedBlocks.map(({ block }) => block)).toEqual([2]);
		expect(buildTrainingSummary(history, NOW)).toMatchObject({
			summary: { programs: [{ programId: "upper-lower", blocks: [1, 2] }] },
		});
	});

	it("brings no body log, settings or animations into the summary", async () => {
		await addWorkout("done", NOW - DAY);
		await saveBodyEntry(
			{ date: "2026-11-10", bodyWeightKg: 71.234, waistCm: 81.234 },
			database,
		);
		await saveSettings({ weightUnit: "lb", restSeconds: 71_234 }, database);
		await database.exerciseAnimations.add({
			exerciseId: "bench",
			durationMs: 51_234,
			box: [1, 1],
			ground: 1,
			joints: [],
			farSide: "l",
			frames: [],
			props: [],
		});
		const result = buildTrainingSummary(
			await readTrainingHistory(database),
			NOW,
		);
		const json = JSON.stringify(result);
		expect(json).toContain("Bench Press");
		// Every value stored above ends in 1234; "lb" is the unit.
		expect(json).not.toMatch(/1\.?234|"lb"/);
	});
});
