import { describe, expect, it } from "vitest";
import { getTrackValue } from "./poseHelpers";

describe("getTrackValue", () => {
	const keys = [
		[0, 1],
		[1, 3],
		[2, 3],
		[4, -2],
	] as const;

	it("passes through every key and holds before and after them", () => {
		for (const [time, value] of keys)
			expect(getTrackValue(time, keys)).toBeCloseTo(value);
		expect(getTrackValue(-1, keys)).toBe(1);
		expect(getTrackValue(9, keys)).toBe(-2);
	});

	it("never overshoots, so a planted foot stays planted", () => {
		for (let t = 1; t <= 2; t += 0.1)
			expect(getTrackValue(t, keys)).toBeCloseTo(3);
		for (let t = 2; t <= 4; t += 0.1) {
			expect(getTrackValue(t, keys)).toBeLessThanOrEqual(3);
			expect(getTrackValue(t, keys)).toBeGreaterThanOrEqual(-2);
		}
	});
});
