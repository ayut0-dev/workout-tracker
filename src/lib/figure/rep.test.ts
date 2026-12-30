import { describe, expect, it } from "vitest";
import { getRepMoment, getRepSeconds, type RepTiming } from "./rep";

const lift: RepTiming = { tempo: [2, 1, 1, 0.5] };

describe("getRepMoment", () => {
	it("goes out, holds, comes back and rests", () => {
		expect(getRepSeconds(lift)).toBe(4.5);
		expect(getRepMoment(lift, 0)).toEqual({ k: 0, phase: 0 });
		expect(getRepMoment(lift, 1)).toEqual({ k: 0.5, phase: 0 });
		expect(getRepMoment(lift, 2.5)).toEqual({ k: 1, phase: 0 });
		expect(getRepMoment(lift, 3.5)).toEqual({ k: 0.5, phase: 1 });
		expect(getRepMoment(lift, 4.2)).toEqual({ k: 0, phase: 1 });
	});

	it("loops", () => {
		expect(getRepMoment(lift, 4.5 * 3 + 1).k).toBeCloseTo(0.5);
		expect(getRepMoment(lift, -3.5).k).toBeCloseTo(0.5);
	});

	it("swings between both ends for a sway", () => {
		const sway = { ...lift, sway: true };
		expect(getRepMoment(sway, 0).k).toBe(-1);
		expect(getRepMoment(sway, 1).k).toBe(0);
		expect(getRepMoment(sway, 2.5).k).toBe(1);
	});
});

describe("a cycle", () => {
	it("runs evenly and starts over", () => {
		const timing = { tempo: [2, 0, 0, 0], cycle: true } as const;
		expect(getRepMoment(timing, 0.5).k).toBeCloseTo(0.25);
		expect(getRepMoment(timing, 1.5).k).toBeCloseTo(0.75);
		expect(getRepMoment(timing, 2.5).k).toBeCloseTo(0.25);
	});
});
