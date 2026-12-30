// Rest skeleton of the figure, in metres. Y up, facing +Z, the person's left is +X.
// Shared by the sculpting script (build-body.mjs) and the page.
export const LENGTHS = {
	upperArm: 0.285,
	foreArm: 0.25,
	hand: 0.075,
	thigh: 0.42,
	shin: 0.415,
};

const s35 = Math.sin((35 * Math.PI) / 180);
const c35 = Math.cos((35 * Math.PI) / 180);
export const ARM_DIR = [s35, -c35, 0];

const sh = [0.18, 1.42, -0.015];
const reach = (d) => [sh[0] + ARM_DIR[0] * d, sh[1] + ARM_DIR[1] * d, sh[2]];

/** Left side; the right mirrors X. */
export const REST = {
	pelvis: [0, 0.95, 0],
	spine: [0, 1.06, 0],
	chest: [0, 1.22, -0.005],
	neck: [0, 1.475, -0.02],
	head: [0, 1.56, 0],
	shoulder: sh,
	elbow: reach(LENGTHS.upperArm),
	wrist: reach(LENGTHS.upperArm + LENGTHS.foreArm),
	grip: reach(LENGTHS.upperArm + LENGTHS.foreArm + LENGTHS.hand),
	hip: [0.092, 0.92, 0],
	knee: [0.092, 0.5, 0],
	ankle: [0.092, 0.085, 0],
	ball: [0.1, 0.03, 0.13],
};

const CORE = ["pelvis", "spine", "chest", "neck", "head"];
const SIDE = [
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
];
export const BONES = [
	...CORE,
	...SIDE.map((b) => `l_${b}`),
	...SIDE.map((b) => `r_${b}`),
];

/** The app's muscle groups (src/db/types.ts), in the order build-body.mjs stores them. */
export const MUSCLES = [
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
