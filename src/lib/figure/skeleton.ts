/**
 * The figure's rest skeleton, in metres: Y up, facing +Z, the person's left on
 * +X. Shared by the app and `scripts/build-figure-body.mjs`, so it has no
 * imports that survive type stripping.
 */
import type { MuscleGroup } from "../../db/types";

export type Vec3 = readonly [number, number, number];
export type Side = "l" | "r";

export const LIMB_LENGTHS = {
	upperArm: 0.285,
	foreArm: 0.25,
	/** Wrist to the middle of the closed fist, where a bar sits. */
	hand: 0.075,
	thigh: 0.42,
	shin: 0.415,
};

/** At rest the arms hang 35° away from the body. */
const ARM_ANGLE = (35 * Math.PI) / 180;
export const REST_ARM_DIRECTION: Vec3 = [
	Math.sin(ARM_ANGLE),
	-Math.cos(ARM_ANGLE),
	0,
];

const SHOULDER: Vec3 = [0.18, 1.42, -0.015];

function getPointOnArm(distance: number): Vec3 {
	return [
		SHOULDER[0] + REST_ARM_DIRECTION[0] * distance,
		SHOULDER[1] + REST_ARM_DIRECTION[1] * distance,
		SHOULDER[2],
	];
}

/** Rest joints; the paired ones are the left side, and the right mirrors X. */
export const REST_JOINTS = {
	pelvis: [0, 0.95, 0],
	spine: [0, 1.06, 0],
	chest: [0, 1.22, -0.005],
	neck: [0, 1.475, -0.02],
	head: [0, 1.56, 0],
	shoulder: SHOULDER,
	elbow: getPointOnArm(LIMB_LENGTHS.upperArm),
	wrist: getPointOnArm(LIMB_LENGTHS.upperArm + LIMB_LENGTHS.foreArm),
	hip: [0.092, 0.92, 0],
	knee: [0.092, 0.5, 0],
	ankle: [0.092, 0.085, 0],
	ball: [0.1, 0.03, 0.13],
} satisfies Record<string, Vec3>;

export const CORE_BONES = ["pelvis", "spine", "chest", "neck", "head"] as const;
/** The `Mid` and `Twist` bones sit half-way between their neighbours, so a bent joint keeps its volume. */
export const SIDE_BONES = [
	"shoulderMid",
	"upperArm",
	"elbowMid",
	"foreArm",
	"foreTwist",
	"hand",
	"hipMid",
	"thigh",
	"kneeMid",
	"shin",
	"foot",
	"toe",
] as const;

export type CoreBone = (typeof CORE_BONES)[number];
export type SideBone = (typeof SIDE_BONES)[number];

/** Muscle ids stored in the body file are indexes into this list: append only. */
export const FIGURE_MUSCLES: readonly MuscleGroup[] = [
	"chest",
	"lats",
	"upper-back",
	"lower-back",
	"front-delts",
	"side-delts",
	"rear-delts",
	"biceps",
	"triceps",
	"forearms",
	"abs",
	"glutes",
	"quads",
	"hamstrings",
	"adductors",
	"calves",
];
