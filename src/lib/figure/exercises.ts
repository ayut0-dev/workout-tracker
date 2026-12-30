/**
 * The exercises the 3D figure can perform. Each says where the hips are and
 * what the hands and feet hold on to; `solvePose` does the rest. Metres and
 * degrees; k runs 0 → 1 → 0 over a rep (-1 → 1 → -1 for a sway).
 *
 * Poses are written by hand from the shipped instructions, not measured from
 * video, so the owner checks each one before it ships (ADR-0030). Add the name
 * to `figureNames.ts` too.
 */
import type { Vector3 } from "three";
import type { Vec3 } from "./skeleton";
import {
	ARM_REACH,
	type FigureExercise,
	type Joints,
	type LimbPose,
} from "./solve";

function mix(from: number, to: number, k: number): number {
	return from + (to - from) * k;
}

function mixVectors(from: Vec3, to: Vec3, k: number): Vec3 {
	return [
		mix(from[0], to[0], k),
		mix(from[1], to[1], k),
		mix(from[2], to[2], k),
	];
}

function getSin(degrees: number): number {
	return Math.sin((degrees * Math.PI) / 180);
}

function getCos(degrees: number): number {
	return Math.cos((degrees * Math.PI) / 180);
}

/** The height of a hand at x, z on a straight arm, above or below the shoulder. */
function getStraightArmHeight(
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
function getLiftedShoulder({ x, y, z }: Vector3) {
	return { x: x - Math.sign(x) * 0.02, y: y + 0.045, z };
}

function getGripCenter({ l, r }: Joints): Vector3 {
	return l.hand.clone().add(r.hand).multiplyScalar(0.5);
}

const OVERHAND: Vec3 = [-1, 0, 0];
const PULLEY: Vec3 = [0, 2.12, 0.06];
/** In front and to the dumbbell side, so the band clears the front knee. */
const BAND_ANCHOR: Vec3 = [-0.8, 0.12, 0.95];

const squat: FigureExercise = {
	name: "Squat (Barbell)",
	primary: ["quads", "glutes"],
	secondary: ["adductors", "hamstrings", "lower-back"],
	tempo: [1.5, 0.25, 1.1, 0.45],
	moves: ["Lower", "Drive up"],
	view: { yaw: 55, pitch: 8 },
	poseBody(k) {
		const lean = mix(3, 41, k);
		return {
			// Set back by the lean, so the bar stays over the middle of the foot.
			pelvis: [0, mix(0.94, 0.485, k), 0.075 - 0.47 * getSin(lean)],
			turn: { pitch: lean },
			spine: { pitch: mix(2, -5, k) },
			head: { pitch: mix(-3, -26, k) },
		};
	},
	placeLimbs: (_, torso) => ({
		l: {
			hand: torso.getChestPoint([0.4, 1.435, -0.125]),
			elbow: torso.getChestDirection([0.35, -1, -0.55]),
			thumb: OVERHAND,
			foot: [0.17, 0.085, 0],
			footTurn: { yaw: 14 },
			knee: [0.42, 0, 1],
		},
	}),
	equipment: [
		{ kind: "barbell", place: (joints) => ({ at: getGripCenter(joints) }) },
	],
};

const benchPress: FigureExercise = {
	name: "Bench Press (Barbell)",
	primary: ["chest"],
	secondary: ["front-delts", "triceps"],
	tempo: [1.4, 0.3, 1.0, 0.5],
	moves: ["Lower", "Press"],
	view: { yaw: 50, pitch: 22 },
	poseBody: () => ({
		pelvis: [0, 0.56, 0.16],
		turn: { pitch: -93 },
		spine: { pitch: -6 },
		head: { pitch: 8 },
	}),
	placeLimbs(k, torso) {
		const top = getStraightArmHeight(torso.shoulder.l, 0.4, -0.31, "up");
		return {
			l: {
				// A shallow arc: from over the shoulders to the lower chest.
				hand: [0.4, mix(top, 0.715, k), mix(-0.31, -0.2, getSin(k * 90))],
				elbow: [0.75, -1, 0.55],
				thumb: OVERHAND,
				foot: [0.27, 0.085, 0.44],
				footTurn: { yaw: 18 },
				knee: [0.45, 1, 0.8],
			},
		};
	},
	equipment: [
		{ kind: "bench", length: 1.25, place: () => ({ at: [0, 0, -0.24] }) },
		{ kind: "barbell", place: (joints) => ({ at: getGripCenter(joints) }) },
	],
};

const romanianDeadlift: FigureExercise = {
	name: "Romanian Deadlift (Barbell)",
	primary: ["hamstrings", "glutes"],
	secondary: ["lower-back", "forearms"],
	tempo: [1.6, 0.2, 1.1, 0.4],
	moves: ["Hinge back", "Stand tall"],
	view: { yaw: 68, pitch: 6 },
	poseBody: (k) => ({
		pelvis: [0, mix(0.94, 0.86, k), mix(0, -0.24, k)],
		turn: { pitch: mix(0, 74, k) },
		spine: { pitch: mix(0, -3, k) },
		head: { pitch: mix(0, -22, k) },
	}),
	placeLimbs(k, torso) {
		const z = mix(0.115, 0.085, k);
		return {
			l: {
				hand: [
					0.25,
					getStraightArmHeight(torso.shoulder.l, 0.25, z, "down"),
					z,
				],
				elbow: [0.6, 0, -1],
				thumb: OVERHAND,
				foot: [0.105, 0.085, 0],
				footTurn: { yaw: 6 },
				knee: [0.1, 0, 1],
			},
		};
	},
	equipment: [
		{ kind: "barbell", place: (joints) => ({ at: getGripCenter(joints) }) },
	],
};

const latPulldown: FigureExercise = {
	name: "Lat Pulldown (Cable)",
	primary: ["lats"],
	secondary: ["biceps", "upper-back", "rear-delts"],
	tempo: [1.0, 0.35, 1.5, 0.4],
	moves: ["Pull", "Let it rise"],
	view: { yaw: -142, pitch: 10 },
	poseBody: (k) => ({
		pelvis: [0, 0.625, -0.02],
		turn: { pitch: mix(-3, -14, k) },
		spine: { pitch: mix(0, -6, k) },
		head: { pitch: mix(-6, 6, k) },
	}),
	placeLimbs(k, torso) {
		const top = getStraightArmHeight(
			getLiftedShoulder(torso.shoulder.l),
			0.4,
			0.06,
			"up",
		);
		return {
			l: {
				hand: [0.4, mix(top, 1.115, k), mix(0.06, 0.1, k)],
				elbow: mixVectors([0.5, -0.4, 0.3], [0.35, -1, -0.35], k),
				thumb: OVERHAND,
				foot: [0.13, 0.085, 0.4],
				footTurn: { yaw: 6 },
				knee: [0.12, 1, 0.8],
			},
		};
	},
	equipment: [
		{ kind: "pulldownSeat", place: () => ({ at: [0, 0, 0] }) },
		{ kind: "pulldownBar", place: (joints) => ({ at: getGripCenter(joints) }) },
		{
			kind: "cable",
			place: (joints) => ({ from: getGripCenter(joints), to: PULLEY }),
		},
	],
};

const halfKneelingPress: FigureExercise = {
	name: "Half-Kneeling Single-Arm Dumbbell Press",
	primary: ["front-delts", "side-delts", "triceps"],
	secondary: ["abs", "glutes", "upper-back", "chest"],
	workingArm: "r",
	tempo: [1.0, 0.35, 1.8, 0.4],
	moves: ["Press", "Lower"],
	view: { yaw: -80, pitch: 8 },
	poseBody: () => ({ pelvis: [0, 0.515, 0] }),
	// The dumbbell is on the front-foot side; a band pulls the other hand towards it.
	placeLimbs(k, torso) {
		const top = getStraightArmHeight(
			getLiftedShoulder(torso.shoulder.r),
			-0.19,
			0,
			"up",
		);
		return {
			l: {
				hand: [0.08, 1.02, 0.42],
				elbow: [1, -0.8, 0],
				thumb: [0, 1, 0.2],
				foot: [0.1, 0.165, -0.39],
				footTurn: { pitch: 68 },
				knee: [0, -1, 1],
			},
			r: {
				hand: [mix(-0.27, -0.19, k), mix(1.05, top, k), mix(0.09, 0, k)],
				elbow: mixVectors([-0.45, -1, 0.35], [-0.15, -0.2, 1], k),
				thumb: mixVectors([0.35, 0, -1], [1, 0, -0.35], k),
				foot: [-0.12, 0.085, 0.45],
				footTurn: { yaw: -4 },
				knee: [-0.1, 1, 1],
			},
		};
	},
	equipment: [
		{ kind: "mat", length: 1.3, place: () => ({ at: [0, -0.012, 0] }) },
		{ kind: "dumbbell", place: ({ r }) => ({ at: r.hand, axis: r.thumb }) },
		{ kind: "band", place: ({ l }) => ({ from: l.hand, to: BAND_ANCHOR }) },
		{
			kind: "anchor",
			place: () => ({ at: [BAND_ANCHOR[0], 0, BAND_ANCHOR[2]] }),
		},
	],
};

const invertedRow: FigureExercise = {
	name: "Inverted Row",
	primary: ["lats", "upper-back"],
	secondary: ["rear-delts", "biceps", "forearms", "abs", "glutes"],
	tempo: [1.0, 0.35, 1.4, 0.4],
	moves: ["Pull", "Lower"],
	view: { yaw: 62, pitch: 10 },
	poseBody(k) {
		// Knees to shoulders stay one line, turning about the knees.
		const angle = mix(0, 28, k);
		return {
			pelvis: [0, 0.495 + 0.45 * getSin(angle), 0.92 - 0.45 * getCos(angle)],
			turn: { pitch: angle - 90 },
			head: { pitch: 6 },
		};
	},
	placeLimbs: (k) => ({
		l: {
			hand: [0.29, 1.075, 0.05],
			elbow: mixVectors([0.6, -1, 0.3], [0.65, -1, 0.5], k),
			thumb: OVERHAND,
			foot: [0.11, 0.085, 0.92],
			footTurn: { yaw: 5 },
			knee: [0, 1, 0.6],
		},
	}),
	equipment: [
		{ kind: "bar", length: 1.3, place: () => ({ at: [0, 1.075, 0.05] }) },
		{ kind: "posts", place: () => ({ at: [0, 0, 0.05] }) },
	],
};

const windshieldWiper: FigureExercise = {
	name: "Supine Windshield Wiper (Kettlebell + Roller)",
	primary: ["glutes"],
	secondary: ["adductors", "abs", "front-delts", "forearms"],
	tempo: [1.7, 0.35, 1.7, 0.35],
	sway: true,
	moves: ["Left", "Right"],
	view: { yaw: 38, pitch: 26 },
	// The pelvis follows the legs part of the way; the back untwists, so the shoulders stay down.
	poseBody: (k) => ({
		pelvis: [0, 0.135, 0.1],
		turn: { pitch: -90, twist: -20 * k },
		spine: { yaw: 20 * k },
		head: { pitch: 4 },
	}),
	placeLimbs(k, torso) {
		const hips = torso.hip.l.clone().add(torso.hip.r).multiplyScalar(0.5);
		const x = getSin(66 * k);
		const y = getCos(66 * k);
		const handY =
			getStraightArmHeight(torso.shoulder.l, 0.043, -0.33, "up") - 0.006;
		// Hips and knees at 90°, the knees a roller apart, rolling as one unit.
		const placeSide = (sign: 1 | -1): LimbPose => ({
			hand: [0.043 * sign, handY, -0.33],
			elbow: [sign, -0.3, 0.35],
			thumb: [0, 0, -1],
			foot: [
				hips.x + x * 0.41 + y * 0.135 * sign,
				hips.y + y * 0.41 - x * 0.135 * sign,
				hips.z + 0.4,
			],
			footTurn: { pitch: 5 },
			knee: [x, y, 0.12],
		});
		return { l: placeSide(1), r: placeSide(-1) };
	},
	equipment: [
		{ kind: "mat", length: 1.9, place: () => ({ at: [0, 0, 0] }) },
		{ kind: "kettlebell", place: (joints) => ({ at: getGripCenter(joints) }) },
		{
			kind: "roller",
			length: 0.17,
			place: ({ l, r }) => ({
				at: l.knee.clone().add(r.knee).multiplyScalar(0.5),
				axis: l.knee.clone().sub(r.knee),
			}),
		},
	],
};

export const FIGURE_EXERCISES: readonly FigureExercise[] = [
	squat,
	benchPress,
	romanianDeadlift,
	latPulldown,
	halfKneelingPress,
	invertedRow,
	windshieldWiper,
];
