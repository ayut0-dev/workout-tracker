import { describe, expect, it } from "vitest";
import block1 from "../../programs/block-1.json?raw";
import { normalizeExerciseName } from "../db/index";
import { parseProgram } from "../db/programFormat";
import { parseStarterExercises } from "../db/starterExercises";
import type { SetMeasure } from "../db/types";
import { readBundledStarterExercises } from "./bundledStarterExercises";

/**
 * Keeps the shipped starter list (ADR-0023) in step with the program it must
 * cover: every exercise of `programs/block-1.json`, with its measure.
 */

async function readStarterMeasures(): Promise<Map<string, SetMeasure>> {
	const starters = parseStarterExercises(await readBundledStarterExercises());
	return new Map(
		starters.map((s) => [normalizeExerciseName(s.name), s.measure]),
	);
}

describe("readBundledStarterExercises", () => {
	it("returns a valid starter file with 72 exercises", async () => {
		expect(await readStarterMeasures()).toHaveProperty("size", 72);
	});

	it("holds every block-1 exercise with the measure the program gives it", async () => {
		const parsed = parseProgram(block1);
		if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
		const measures = await readStarterMeasures();
		const exercises = parsed.program.blocks.flatMap((block) =>
			block.weeks.flatMap((week) => week.days.flatMap((day) => day.exercises)),
		);
		// The program may state a measure on any mention; unstated means the
		// import creates the exercise as weight-reps (ADR-0019).
		const programMeasures = new Map<string, SetMeasure>();
		for (const exercise of exercises) {
			const key = normalizeExerciseName(exercise.name);
			if (exercise.measure !== undefined) {
				programMeasures.set(key, exercise.measure);
			} else if (!programMeasures.has(key)) {
				programMeasures.set(key, "weight-reps");
			}
		}
		for (const exercise of exercises) {
			const key = normalizeExerciseName(exercise.name);
			expect(measures.get(key), exercise.name).toBe(programMeasures.get(key));
		}
	});
});
