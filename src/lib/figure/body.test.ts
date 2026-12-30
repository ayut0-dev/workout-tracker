import { describe, expect, it } from "vitest";
import bodyDataUrl from "../../assets/figure-body.bin?inline";
import { decodeFigureBody } from "./body";
import { FIGURE_MUSCLES } from "./skeleton";
import { BONE_COUNT, buildRestBones } from "./solve";

const response = await fetch(bodyDataUrl);
const file = await response.arrayBuffer();

describe("the bundled figure body", () => {
	it("stays small enough to precache", () => {
		expect(file.byteLength).toBeLessThan(250_000);
	});

	it("decodes to a person standing on the floor", async () => {
		const { positions } = await decodeFigureBody(file);
		let lowest = 9;
		let highest = -9;
		for (let i = 1; i < positions.length; i += 3) {
			lowest = Math.min(lowest, positions[i] ?? 0);
			highest = Math.max(highest, positions[i] ?? 0);
		}
		expect(lowest).toBeGreaterThan(-0.01);
		expect(lowest).toBeLessThan(0.02);
		expect(highest).toBeCloseTo(1.765, 1);
	});

	it("refers only to bones, muscles and vertices that exist", async () => {
		const body = await decodeFigureBody(file);
		const vertexCount = body.positions.length / 3;
		expect(buildRestBones()).toHaveLength(BONE_COUNT);
		expect(Math.max(...new Set(body.boneIndexes))).toBeLessThan(BONE_COUNT);
		expect(Math.max(...new Set(body.triangles))).toBe(vertexCount - 1);
		const muscles = new Set(body.muscles.filter((_, i) => i % 2 === 0));
		expect(muscles.size).toBe(FIGURE_MUSCLES.length);
		expect(Math.max(...muscles)).toBeLessThan(FIGURE_MUSCLES.length);
	});

	it("shares each vertex fully between its bones", async () => {
		const { boneWeights } = await decodeFigureBody(file);
		for (let i = 0; i < boneWeights.length; i += 4) {
			const sum = boneWeights.subarray(i, i + 4).reduce((a, b) => a + b, 0);
			if (sum !== 255) expect(sum).toBe(255);
		}
	});

	it("rejects a file that is not a figure", async () => {
		await expect(decodeFigureBody(new ArrayBuffer(20))).rejects.toThrow();
	});
});
