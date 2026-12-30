import { Line3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import starter from "../../../assets/starter-exercises.json";
import { FIGURE_NAMES, findFigureName } from "../figureNames";
import { getRepMoment, getRepSeconds } from "../rep";
import type { Vec3 } from "../skeleton";
import {
	type FigureExercise,
	type Joints,
	type LimbJoints,
	solvePose,
} from "../solve";
import { FIGURE_EXERCISES } from "./index";

const FRAME = 1 / 60;
const TOLERANCE_M = 0.003;
/** The ball of the foot sits 3 cm up in a flat shoe. */
const LOWEST_JOINT_M = 0.02;
/** A fast arm swing in a jump; a skipped frame would be far quicker. */
const FASTEST_M_PER_S = 7;

function listPoints({ core, l, r }: Joints): Vector3[] {
	const listLimb = ({ thumb: _direction, ...points }: LimbJoints) =>
		Object.values(points);
	return [...Object.values(core), ...listLimb(l), ...listLimb(r)];
}

/** Room a band or cable needs around the middle of a leg, the trunk or the head. */
const LINE_CLEARANCE_M = 0.09;
const LINE_SAMPLES = 40;

function getEnd(to: Vec3 | Vector3): Vector3 {
	return to instanceof Vector3 ? to : new Vector3(...to);
}

/** The closest a band or cable comes to the legs, trunk and head. */
function measureLineClearance(exercise: FigureExercise, joints: Joints) {
	const { core, l, r } = joints;
	const parts = [
		new Line3(core.pelvis, core.chest),
		new Line3(core.neck, core.head),
		...[l, r].flatMap(({ hip, knee, ankle }) => [
			new Line3(hip, knee),
			new Line3(knee, ankle),
		]),
	];
	let closest = Number.POSITIVE_INFINITY;
	for (const { kind, place } of exercise.equipment) {
		if (kind !== "band" && kind !== "cable") continue;
		const placement = place(joints, 0);
		if (!("from" in placement)) continue;
		const line = new Line3(placement.from, getEnd(placement.to));
		for (let i = 0; i <= LINE_SAMPLES; i++) {
			const point = line.at(i / LINE_SAMPLES, new Vector3());
			for (const part of parts) {
				const nearest = part.closestPointToPoint(point, true, new Vector3());
				closest = Math.min(closest, nearest.distanceTo(point));
			}
		}
	}
	return closest;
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

	it("covers every starter exercise by its exact name", () => {
		const starterNames = starter.exercises.map(({ name }) => name);
		expect([...FIGURE_NAMES].sort()).toEqual([...starterNames].sort());
	});

	it("matches ignoring case and spacing", () => {
		expect(findFigureName("  inverted   ROW ")).toBe("Inverted Row");
		expect(findFigureName("Handstand")).toBeUndefined();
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

	it("keeps bands and cables clear of the body", () => {
		for (const { joints } of rep)
			expect(measureLineClearance(exercise, joints)).toBeGreaterThan(
				LINE_CLEARANCE_M,
			);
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

describe("the half-kneeling press", () => {
	it("keeps the band in front of the front knee", () => {
		const press = FIGURE_EXERCISES.find(({ name }) =>
			name.startsWith("Half-Kneeling"),
		);
		const band = press?.equipment.find(({ kind }) => kind === "band");
		if (press === undefined || band === undefined) throw new Error("no band");
		const { joints } = solvePose(press, 0);
		const placement = band.place(joints, 0);
		if (!("from" in placement)) throw new Error("the band is not stretched");
		const { from } = placement;
		const to = getEnd(placement.to);
		const { knee } = joints.r;
		const crossing = from.clone().lerp(to, (knee.x - from.x) / (to.x - from.x));
		expect(crossing.z).toBeGreaterThan(knee.z);
	});
});
