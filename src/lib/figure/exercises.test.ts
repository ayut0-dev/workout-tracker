import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import starter from "../../assets/starter-exercises.json";
import { FIGURE_EXERCISES } from "./exercises";
import { FIGURE_NAMES, findFigureName } from "./figureNames";
import { getRepMoment, getRepSeconds } from "./rep";
import {
	type FigureExercise,
	type Joints,
	type LimbJoints,
	solvePose,
} from "./solve";

const FRAME = 1 / 60;
const TOLERANCE_M = 0.003;
/** The ball of the foot sits 3 cm up in a flat shoe. */
const LOWEST_JOINT_M = 0.02;
const FASTEST_M_PER_S = 3;

function listPoints({ core, l, r }: Joints): Vector3[] {
	const listLimb = ({ thumb: _direction, ...points }: LimbJoints) =>
		Object.values(points);
	return [...Object.values(core), ...listLimb(l), ...listLimb(r)];
}

function solveRep(exercise: FigureExercise) {
	const count = Math.ceil(getRepSeconds(exercise) / FRAME) + 1;
	return Array.from({ length: count }, (_, i) =>
		solvePose(exercise, getRepMoment(exercise, i * FRAME).k),
	);
}

describe("FIGURE_NAMES", () => {
	it("lists exactly the exercises that have poses", () => {
		expect(FIGURE_EXERCISES.map(({ name }) => name)).toEqual(FIGURE_NAMES);
	});

	it("uses the starter exercises' names, so a new library matches", () => {
		const starterNames = starter.exercises.map(({ name }) => name);
		for (const name of FIGURE_NAMES) expect(starterNames).toContain(name);
	});

	it("matches ignoring case and spacing", () => {
		expect(findFigureName("  inverted   ROW ")).toBe("Inverted Row");
		expect(findFigureName("Wall Slide")).toBeUndefined();
	});
});

describe.each(
	FIGURE_EXERCISES.map((exercise) => [exercise.name, exercise] as const),
)("%s", (_name, exercise) => {
	const rep = solveRep(exercise);

	it("keeps hands and feet on what they hold", () => {
		for (const { reachError } of rep)
			expect(reachError).toBeLessThan(TOLERANCE_M);
	});

	it("stays above the floor", () => {
		for (const { joints } of rep)
			for (const point of listPoints(joints))
				expect(point.y).toBeGreaterThan(LOWEST_JOINT_M);
	});

	it("moves without jumps, also where it loops", () => {
		rep.forEach(({ joints }, i) => {
			const before = listPoints(
				(rep[i - 1] ?? rep[rep.length - 1] ?? rep[0])?.joints ?? joints,
			);
			listPoints(joints).forEach((point, j) => {
				expect(point.distanceTo(before[j] ?? new Vector3())).toBeLessThan(
					FASTEST_M_PER_S * FRAME,
				);
			});
		});
	});

	it("names each muscle once", () => {
		const muscles = [...exercise.primary, ...exercise.secondary];
		expect(new Set(muscles).size).toBe(muscles.length);
		expect(exercise.primary.length).toBeGreaterThan(0);
	});
});

describe("solvePose", () => {
	it("mirrors the left side when only that is given", () => {
		const squat = FIGURE_EXERCISES.find(({ name }) => name.startsWith("Squat"));
		if (squat === undefined) throw new Error("no squat");
		const { l, r } = solvePose(squat, 1).joints;
		expect(r.knee.x).toBeCloseTo(-l.knee.x);
		expect(r.knee.y).toBeCloseTo(l.knee.y);
		expect(r.hand.x).toBeCloseTo(-l.hand.x);
	});

	it("reports a hand target that is out of reach", () => {
		const row = FIGURE_EXERCISES.find(({ name }) => name === "Inverted Row");
		if (row === undefined) throw new Error("no row");
		const placeLimbs: FigureExercise["placeLimbs"] = (k, torso) => {
			const { l } = row.placeLimbs(k, torso);
			return { l: { ...l, hand: [0.3, 3, 0] } };
		};
		expect(solvePose({ ...row, placeLimbs }, 0).reachError).toBeGreaterThan(1);
	});
});
