import { describe, expect, it } from "vitest";
import animations from "../assets/exercise-animations.json?raw";
import instructions from "../assets/exercise-instructions.json?raw";
import starters from "../assets/starter-exercises.json?raw";
import { parseAnimationFile } from "./animationFormat";
import { normalizeExerciseName } from "./index";
import { parseInstructionsFile } from "./instructionsFormat";
import { parseStarterExercises } from "./starterExercises";

function readShippedEntries() {
	const parsed = parseInstructionsFile(instructions);
	if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
	return parsed.entries;
}

function readAnimatedNames(): Set<string> {
	const parsed = parseAnimationFile(animations);
	if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
	return new Set(
		parsed.entries.map((entry) => normalizeExerciseName(entry.exercise)),
	);
}

describe("the shipped instructions file", () => {
	it("covers exactly the starter exercises the animation file does not explain", () => {
		// A renamed starter would otherwise be skipped silently, and a name must
		// not be explained in both files (ADR-0024).
		const animated = readAnimatedNames();
		const unexplained = parseStarterExercises(starters)
			.map((starter) => starter.name)
			.filter((name) => !animated.has(normalizeExerciseName(name)));
		const shipped = readShippedEntries().map((entry) => entry.exercise);
		expect(shipped.sort()).toEqual(unexplained.sort());
	});
});
