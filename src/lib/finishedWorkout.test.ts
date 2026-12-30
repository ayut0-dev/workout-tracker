import { describe, expect, it } from "vitest";
import type { WorkoutDetail } from "../db";
import type { Exercise } from "../db/types";
import { describeSetCount, summarizeFinishedWorkout } from "./finishedWorkout";

const MINUTE = 60_000;

const library = new Map<string, Exercise>([
	["bench", { id: "bench", name: "Bench Press", nameKey: "bench press" }],
	[
		"plank",
		{ id: "plank", name: "Plank", nameKey: "plank", measure: "seconds" },
	],
]);

const detail: WorkoutDetail = {
	workout: { id: "w", name: "Push", startedAt: 0, endedAt: 50 * MINUTE },
	exercises: [
		{
			workoutExercise: {
				id: "a",
				workoutId: "w",
				exerciseId: "bench",
				order: 0,
			},
			sets: [
				{
					id: "1",
					workoutExerciseId: "a",
					order: 0,
					weightKg: 40,
					reps: 10,
					warmup: true,
					completedAt: 1,
				},
				{
					id: "2",
					workoutExerciseId: "a",
					order: 1,
					weightKg: 100,
					reps: 5,
					completedAt: 2,
				},
				{ id: "3", workoutExerciseId: "a", order: 2, weightKg: 100, reps: 5 },
			],
		},
		{
			workoutExercise: {
				id: "b",
				workoutId: "w",
				exerciseId: "plank",
				order: 1,
			},
			sets: [
				{
					id: "4",
					workoutExerciseId: "b",
					order: 0,
					seconds: 45,
					completedAt: 3,
				},
			],
		},
		{
			workoutExercise: {
				id: "c",
				workoutId: "w",
				exerciseId: "gone",
				order: 2,
			},
			sets: [
				{ id: "5", workoutExerciseId: "c", order: 0, completedAt: 4 },
				{ id: "6", workoutExerciseId: "c", order: 1 },
			],
		},
	],
};

describe("summarizeFinishedWorkout", () => {
	it("lists each exercise's complete sets by its measure, and the totals", () => {
		expect(summarizeFinishedWorkout(detail, library, "kg")).toEqual({
			name: "Push",
			durationMs: 50 * MINUTE,
			volumeKg: 500,
			completeSetCount: 4,
			exercises: [
				{
					workoutExerciseId: "a",
					name: "Bench Press",
					setsText: "2 of 3 sets",
					completeSets: [
						{ id: "1", text: "W 40 kg × 10" },
						{ id: "2", text: "100 kg × 5" },
					],
				},
				{
					workoutExerciseId: "b",
					name: "Plank",
					setsText: "1 set",
					completeSets: [{ id: "4", text: "45 s" }],
				},
				{
					workoutExerciseId: "c",
					name: "Unknown exercise",
					setsText: "1 of 2 sets",
					completeSets: [{ id: "5", text: "–" }],
				},
			],
		});
	});

	it("shows weights in the user's unit", () => {
		const summary = summarizeFinishedWorkout(detail, library, "lb");
		expect(summary.exercises[0]?.completeSets[1]?.text).toBe("220.5 lb × 5");
	});
});

describe("describeSetCount", () => {
	it.each([
		[0, 0, "0 sets"],
		[1, 1, "1 set"],
		[3, 3, "3 sets"],
		[0, 1, "0 of 1 set"],
		[2, 3, "2 of 3 sets"],
	])("shows %d of %d as %s", (complete, total, text) => {
		expect(describeSetCount(complete, total)).toBe(text);
	});
});
