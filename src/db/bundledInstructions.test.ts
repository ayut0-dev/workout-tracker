import { describe, expect, it } from "vitest";
import instructions from "../assets/exercise-instructions.json?raw";
import starters from "../assets/starter-exercises.json?raw";
import { parseInstructionsFile } from "./instructionsFormat";
import { parseStarterExercises } from "./starterExercises";

function readShippedEntries() {
	const parsed = parseInstructionsFile(instructions);
	if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
	return parsed.entries;
}

describe("the shipped instructions file", () => {
	it("explains exactly the starter exercises", () => {
		// A renamed starter would otherwise be skipped silently (ADR-0024).
		const starterNames = parseStarterExercises(starters).map(
			(starter) => starter.name,
		);
		const shipped = readShippedEntries().map((entry) => entry.exercise);
		expect(shipped.sort()).toEqual(starterNames.sort());
	});
});
