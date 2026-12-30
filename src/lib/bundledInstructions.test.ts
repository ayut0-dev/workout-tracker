import { describe, expect, it } from "vitest";
import { parseInstructionsFile } from "../db/instructionsFormat";
import { readBundledInstructions } from "./bundledInstructions";

async function readShippedEntries() {
	const parsed = parseInstructionsFile(await readBundledInstructions());
	if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
	return parsed.entries;
}

describe("readBundledInstructions", () => {
	it("returns a valid file with the 72 shipped exercises", async () => {
		expect(await readShippedEntries()).toHaveLength(72);
	});

	it("keeps the muscles and attributes that came with the old animation file", async () => {
		const withMuscles = (await readShippedEntries()).filter(
			(entry) => entry.info.primaryMuscles !== undefined,
		);
		expect(withMuscles).toHaveLength(14);
		for (const { info } of withMuscles)
			expect(info).toMatchObject({
				category: expect.any(String),
				equipment: expect.any(String),
			});
	});

	it("links each exercise to its own YouTube video", async () => {
		const urls = (await readShippedEntries()).flatMap(
			(entry) => entry.info.instructionsUrl ?? [],
		);
		for (const url of urls) {
			expect(url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
		}
		expect(new Set(urls).size).toBe(urls.length);
	});
});
