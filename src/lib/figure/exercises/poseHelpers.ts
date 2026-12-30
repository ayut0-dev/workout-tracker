/** Small calculations the exercise poses share. Metres and degrees. */
import { Vector3 } from "three";
import type { Vec3 } from "../skeleton";
import {
	ARM_REACH,
	type Equipment,
	type Joints,
	type LimbPose,
	type Torso,
} from "../solve";

/** Thumb direction of a left hand holding a bar palm down (or palm forward overhead). */
export const OVERHAND: Vec3 = [-1, 0, 0];
export const UNDERHAND: Vec3 = [1, 0, 0];
/** Palms facing each other, arms hanging. */
export const NEUTRAL: Vec3 = [0, 0, 1];

export function mix(from: number, to: number, k: number): number {
	return from + (to - from) * k;
}

export function mixVectors(from: Vec3, to: Vec3, k: number): Vec3 {
	return [
		mix(from[0], to[0], k),
		mix(from[1], to[1], k),
		mix(from[2], to[2], k),
	];
}

export function getSin(degrees: number): number {
	return Math.sin((degrees * Math.PI) / 180);
}

export function getCos(degrees: number): number {
	return Math.cos((degrees * Math.PI) / 180);
}

/** The height of a hand at x, z on a straight arm, above or below the shoulder. */
export function getStraightArmHeight(
	shoulder: { x: number; y: number; z: number },
	x: number,
	z: number,
	way: "up" | "down",
): number {
	const rise = Math.sqrt(
		ARM_REACH ** 2 - (x - shoulder.x) ** 2 - (z - shoulder.z) ** 2,
	);
	return shoulder.y + (way === "up" ? rise : -rise);
}

/** Where the shoulder ends up once it has lifted for an overhead hand. */
export function getLiftedShoulder({ x, y, z }: Vector3) {
	return { x: x - Math.sign(x) * 0.02, y: y + 0.045, z };
}

export function getGripCenter({ l, r }: Joints): Vector3 {
	return l.hand.clone().add(r.hand).multiplyScalar(0.5);
}

/** 0 before `from`, 1 after `to`, easing in between. */
export function getEased(k: number, from: number, to: number): number {
	const t = Math.min(1, Math.max(0, (k - from) / (to - from)));
	return t * t * (3 - 2 * t);
}

export const BARBELL: Equipment = {
	kind: "barbell",
	place: (joints) => ({ at: getGripCenter(joints) }),
};
export const LEFT_DUMBBELL: Equipment = {
	kind: "dumbbell",
	place: ({ l }) => ({ at: l.hand, axis: l.thumb }),
};
export const RIGHT_DUMBBELL: Equipment = {
	kind: "dumbbell",
	place: ({ r }) => ({ at: r.hand, axis: r.thumb }),
};

export const PULL_UP_BAR_HEIGHT = 2.2;
/** Pelvis height with the body hanging from straight arms. */
export const HANGING_PELVIS_HEIGHT = 1.09;
export const PULL_UP_STATION: readonly Equipment[] = [
	{
		kind: "bar",
		length: 1.3,
		place: () => ({ at: [0, PULL_UP_BAR_HEIGHT, 0] }),
	},
	{ kind: "posts", length: 2.3, place: () => ({ at: [0, 0, 0] }) },
];

/** Moments (seconds, or any unit) and the value at each. */
type Track<T> = readonly (readonly [number, T])[];

/**
 * A value that passes through every key without overshooting, and speeds up
 * and slows down smoothly in between. It stands still at both ends.
 */
export function getTrackValue(t: number, keys: Track<number>): number {
	const next = keys.findIndex(([time]) => time > t);
	if (next === 0) return keys[0]?.[1] ?? 0;
	const from = keys[next - 1];
	const to = keys[next];
	if (from === undefined || to === undefined) return keys.at(-1)?.[1] ?? 0;
	const span = to[0] - from[0];
	const u = (t - from[0]) / span;
	const startSlope = getTrackSlope(keys, next - 1) * span;
	const endSlope = getTrackSlope(keys, next) * span;
	return (
		from[1] * (1 + 2 * u) * (1 - u) ** 2 +
		startSlope * u * (1 - u) ** 2 +
		to[1] * u * u * (3 - 2 * u) +
		endSlope * u * u * (u - 1)
	);
}

function getTrackSlope(keys: Track<number>, index: number): number {
	const [before, key, after] = [keys[index - 1], keys[index], keys[index + 1]];
	if (!before || !key || !after) return 0;
	const rising = (key[1] - before[1]) / (key[0] - before[0]);
	const falling = (after[1] - key[1]) / (after[0] - key[0]);
	// A turning point is flat; elsewhere the gentler side counts most.
	return rising * falling <= 0
		? 0
		: (2 * rising * falling) / (rising + falling);
}

export function getTrackVector(t: number, keys: Track<Vec3>): Vec3 {
	const getAxis = (axis: 0 | 1 | 2) =>
		getTrackValue(
			t,
			keys.map(([time, value]) => [time, value[axis]] as const),
		);
	return [getAxis(0), getAxis(1), getAxis(2)];
}

type Point = { x: number; y: number; z: number };
type ArmPose = Pick<LimbPose, "hand" | "elbow" | "thumb">;
type LegPose = Pick<LimbPose, "foot" | "knee" | "footTurn" | "ankleBend">;

/** An arm swung from hanging (0°) forwards (90°) to overhead (180°), or back (negative). */
export function getSwungArm(
	shoulder: Point,
	angle: number,
	{ reach = 0.56, out = 0.06, side = Math.sign(shoulder.x) } = {},
): ArmPose {
	return {
		hand: [
			shoulder.x + side * out,
			shoulder.y - reach * getCos(angle),
			shoulder.z + reach * getSin(angle),
		],
		elbow: [0.4 * side, -getSin(angle), -getCos(angle)],
		thumb: [0, getSin(angle), getCos(angle)],
	};
}

/** The fist on the side of the hip, elbow out. */
export function getArmOnHip(hip: Point): ArmPose {
	const side = Math.sign(hip.x);
	return {
		hand: [hip.x + side * 0.1, hip.y + 0.1, hip.z + 0.06],
		elbow: [side, 0, -0.6],
		thumb: [0, 0, -1],
	};
}

/** Height of the knee joint when kneeling on a mat. */
const KNEELING_KNEE_HEIGHT = 0.065;
const THIGH = 0.42;

/** The pelvis over a knee at Z 0 with the thigh leaning forwards by `lean` degrees. */
export function getKneelingPelvis(
	lean: number,
	kneeHeight = KNEELING_KNEE_HEIGHT,
): Vec3 {
	return [0, kneeHeight + 0.03 + THIGH * getCos(lean), THIGH * getSin(lean)];
}

/** Ankle height that keeps the ball of a foot tipped by `pitch` degrees on the floor. */
export function getTiptoeHeight(pitch: number): number {
	return 0.031 + 0.055 * getCos(pitch) + 0.13 * getSin(pitch);
}

/** Left legs of a half-kneel; mirror one of them for the other side. */
export const KNEELING_LEG = {
	foot: [0.1, 0.165, -0.4],
	footTurn: { pitch: 68 },
	knee: [0, -1, 1],
} satisfies LegPose;
export const FRONT_LEG = {
	foot: [0.12, 0.085, 0.45],
	footTurn: { yaw: 4 },
	knee: [0.1, 1, 1],
} satisfies LegPose;
/** Kneeling with the laces on the floor. */
export const FLAT_SHIN = {
	foot: [0.1, 0.07, -0.41],
	footTurn: { pitch: 165 },
	knee: [0, -1, 1],
} satisfies LegPose;

export const MAT: Equipment = { kind: "mat", place: () => ({ at: [0, 0, 0] }) };

/** One dumbbell held upright against the chest in both hands. */
export const GOBLET_DUMBBELL: Equipment = {
	kind: "dumbbell",
	place: (joints) => ({
		at: getGripCenter(joints),
		axis: new Vector3(0, 1, 0),
	}),
};
export function getGobletArm(torso: Torso): ArmPose {
	return {
		hand: torso.getChestPoint([0.045, 1.24, 0.2]),
		elbow: [0.35, -1, 0.1],
		thumb: torso.getChestDirection([0, 1, 0]),
	};
}
