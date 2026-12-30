/** Machines and cables. How poses are written: see index.ts. */
import { Vector3 } from "three";
import type { Vec3 } from "../skeleton";
import {
	type Equipment,
	type FigureExercise,
	type Joints,
	type LimbPose,
	mirrorVector,
} from "../solve";
import {
	getCos,
	getEased,
	getGripCenter,
	getSin,
	HANGING_PELVIS_HEIGHT,
	mix,
	mixVectors,
	PULL_UP_BAR_HEIGHT,
	PULL_UP_STATION,
	UNDERHAND,
} from "./poseHelpers";

/** Upper arm still, the forearm turned by `angle` from hanging (0°) forwards (90°) to upright (180°). */
const FORE_ARM = 0.325;
function getForearmEnd(elbow: Vec3, angle: number): Vec3 {
	return [
		elbow[0],
		elbow[1] - FORE_ARM * getCos(angle),
		elbow[2] + FORE_ARM * getSin(angle),
	];
}

/** Levers from both hands to a pivot, given for the left side. */
function buildHandLevers(pivot: Vec3): Equipment[] {
	return [
		{ kind: "lever", place: ({ l }) => ({ from: l.hand, to: pivot }) },
		{
			kind: "lever",
			place: ({ r }) => ({ from: r.hand, to: mirrorVector(pivot) }),
		},
	];
}

const SEATED_LEG = {
	foot: [0.17, 0.085, 0.42],
	footTurn: { yaw: 8 },
	knee: [0.2, 1, 0.8],
} satisfies Partial<LimbPose>;

const seatedLegPress: FigureExercise = {
	name: "Seated Leg Press (Machine)",
	primary: ["quads", "glutes"],
	secondary: ["hamstrings", "adductors", "calves"],
	tempo: [1.3, 0.3, 1.6, 0.4],
	moves: ["Push away", "Return"],
	view: { yaw: 58, pitch: 14 },
	poseBody: () => ({
		pelvis: [0, 0.555, -0.02],
		turn: { pitch: -36 },
		head: { pitch: 16 },
	}),
	placeLimbs: (k) => ({
		l: {
			hand: [0.27, 0.46, 0.06],
			elbow: [0.6, 0, -1],
			thumb: [0, 0, 1],
			foot: [0.16, 0.62, mix(0.48, 0.77, k)],
			footTurn: { pitch: -84, yaw: 0 },
			knee: [0.3, 1, 0],
		},
	}),
	equipment: [
		{ kind: "legPressSeat", place: () => ({ at: [0, 0, 0] }) },
		{
			kind: "footPlate",
			place: ({ l }) => ({ at: [0, 0.68, l.ankle.z + 0.09] }),
		},
	],
};

const seatedLegCurl: FigureExercise = {
	name: "Seated Leg Curl (Machine)",
	primary: ["hamstrings"],
	secondary: ["calves"],
	tempo: [1.1, 0.35, 1.7, 0.4],
	moves: ["Curl down", "Return slowly"],
	view: { yaw: 62, pitch: 10 },
	poseBody: () => ({
		pelvis: [0, 0.665, -0.1],
		turn: { pitch: -13 },
		head: { pitch: 8 },
	}),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.hip.l;
		const angle = mix(8, 106, k);
		return {
			l: {
				hand: [0.24, 0.63, 0.12],
				elbow: [0.6, 0, -1],
				thumb: [0, 0, 1],
				foot: [
					x,
					y + 0.01 - 0.414 * getSin(angle),
					z + 0.42 + 0.414 * getCos(angle),
				],
				ankleBend: -8,
				knee: [0, 1, 0.9],
			},
		};
	},
	equipment: [
		{ kind: "legCurlSeat", place: () => ({ at: [0, 0, 0] }) },
		{
			kind: "padRoller",
			length: 0.42,
			place: ({ l }) => ({ at: [0, l.knee.y + 0.115, l.knee.z - 0.12] }),
		},
		{
			kind: "padRoller",
			length: 0.38,
			place: ({ l }) => ({ at: getCalfPadCenter(l.knee, l.ankle) }),
		},
		{
			kind: "lever",
			place: ({ l }) => {
				const [, y, z] = getCalfPadCenter(l.knee, l.ankle);
				return {
					from: new Vector3(0.23, l.knee.y, l.knee.z),
					to: [0.23, y, z],
				};
			},
		},
	],
};

/** Behind both shins, just above the heels. */
function getCalfPadCenter(knee: Vector3, ankle: Vector3): Vec3 {
	const y = ankle.y - knee.y;
	const z = ankle.z - knee.z;
	const length = Math.hypot(y, z);
	return [
		0,
		knee.y + 0.84 * y - (0.1 * z) / length,
		knee.z + 0.84 * z + (0.1 * y) / length,
	];
}

const isoLateralRow: FigureExercise = {
	name: "Iso-Lateral Row (Machine)",
	primary: ["lats", "upper-back"],
	secondary: ["rear-delts", "biceps", "forearms"],
	tempo: [1.1, 0.35, 1.5, 0.4],
	moves: ["Pull", "Reach forward"],
	view: { yaw: -128, pitch: 12 },
	poseBody: () => ({ pelvis: [0, 0.625, -0.02], turn: { pitch: 4 } }),
	placeLimbs: (k) => ({
		l: {
			hand: [mix(0.24, 0.27, k), mix(1.02, 0.94, k), mix(0.6, 0.14, k)],
			elbow: [0.35, -1, mix(-0.2, -0.6, k)],
			thumb: [0, 1, 0.2],
			shoulderReach: mix(0.05, -0.03, k),
			...SEATED_LEG,
		},
	}),
	equipment: [
		{ kind: "rowSeat", place: () => ({ at: [0, 0, 0] }) },
		...buildHandLevers([0.36, 1.9, 0.72]),
	],
};

const reverseFly: FigureExercise = {
	name: "Reverse Fly (Machine)",
	primary: ["rear-delts"],
	secondary: ["upper-back", "side-delts"],
	tempo: [1.1, 0.35, 1.6, 0.4],
	moves: ["Open", "Return slowly"],
	view: { yaw: -146, pitch: 16 },
	poseBody: () => ({ pelvis: [0, 0.625, -0.02], turn: { pitch: 4 } }),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.l;
		const angle = mix(10, 96, k);
		return {
			l: {
				hand: [x + 0.575 * getSin(angle), y - 0.02, z + 0.575 * getCos(angle)],
				elbow: [getCos(angle), -0.6, -getSin(angle)],
				thumb: [0, 1, 0],
				shoulderReach: mix(0.03, -0.03, k),
				...SEATED_LEG,
			},
		};
	},
	// The arms of the machine turn about a line above the shoulders.
	equipment: [
		{ kind: "flyMachine", place: () => ({ at: [0, 0, 0] }) },
		...buildHandLevers([0.18, 1.92, 0]),
	],
};

const PREACHER_ELBOW: Vec3 = [0.18, 0.885, 0.235];
const preacherCurl: FigureExercise = {
	name: "Preacher Curl (Machine)",
	primary: ["biceps"],
	secondary: ["forearms"],
	tempo: [1.1, 0.35, 1.7, 0.4],
	moves: ["Curl", "Lower slowly"],
	view: { yaw: 58, pitch: 12 },
	poseBody: () => ({
		pelvis: [0, 0.625, -0.06],
		turn: { pitch: 7 },
		head: { pitch: 6 },
	}),
	placeLimbs(k) {
		const angle = mix(56, 164, k);
		return {
			l: {
				hand: getForearmEnd(PREACHER_ELBOW, angle),
				elbow: [0, -1, 0.35],
				thumb: UNDERHAND,
				shoulderReach: 0.05,
				...SEATED_LEG,
				foot: [0.2, 0.085, 0.36],
			},
		};
	},
	equipment: [
		{ kind: "preacherSeat", place: () => ({ at: [0, 0, 0] }) },
		{
			kind: "bar",
			length: 0.62,
			place: (joints) => ({ at: getGripCenter(joints) }),
		},
		...([1, -1] as const).map(
			(side): Equipment => ({
				kind: "lever",
				place: (joints) => {
					const { y, z } = getGripCenter(joints);
					return {
						from: new Vector3(
							0.31 * side,
							PREACHER_ELBOW[1],
							PREACHER_ELBOW[2],
						),
						to: [0.31 * side, y, z],
					};
				},
			}),
		),
	],
};

const TRICEPS_PULLEY = 2.05;
const tricepsExtension: FigureExercise = {
	name: "Triceps Extension",
	primary: ["triceps"],
	secondary: ["forearms"],
	tempo: [1.0, 0.4, 1.5, 0.4],
	moves: ["Straighten", "Return slowly"],
	view: { yaw: -62, pitch: 8 },
	poseBody: () => ({
		pelvis: [0, 0.925, -0.03],
		turn: { pitch: 9 },
		head: { pitch: -4 },
	}),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.l;
		const elbow: Vec3 = [x + 0.02, y - 0.283, z + 0.01];
		const [, handY, handZ] = getForearmEnd(elbow, mix(112, 10, k));
		return {
			l: {
				hand: [mix(0.075, 0.15, k), handY + 0.01, handZ],
				elbow: [0.25, -0.35, -1],
				thumb: [0, mix(1, 0.2, k), mix(0.2, 1, k)],
				foot: [0.11, 0.085, 0],
				footTurn: { yaw: 8 },
				knee: [0.1, 0, 1],
			},
		};
	},
	equipment: [
		{
			kind: "cableTower",
			length: TRICEPS_PULLEY,
			place: () => ({ at: [0, 0, 0.62] }),
		},
		// A cable down to the knot, and the two ends of the rope.
		{
			kind: "cable",
			place: (joints) => ({
				from: getRopeKnot(joints),
				to: [0, TRICEPS_PULLEY, 0.62],
			}),
		},
		{
			kind: "band",
			place: (joints) => ({ from: joints.l.hand, to: getRopeKnot(joints) }),
		},
		{
			kind: "band",
			place: (joints) => ({ from: joints.r.hand, to: getRopeKnot(joints) }),
		},
	],
};
function getRopeKnot(joints: Joints): Vector3 {
	const grip = getGripCenter(joints);
	return new Vector3(0, TRICEPS_PULLEY, 0.62)
		.sub(grip)
		.normalize()
		.multiplyScalar(0.17)
		.add(grip);
}

const assistedChinUp: FigureExercise = {
	name: "Chin Up (Assisted)",
	primary: ["lats", "biceps"],
	secondary: ["upper-back", "rear-delts", "forearms"],
	tempo: [1.2, 0.3, 1.6, 0.4],
	moves: ["Pull", "Lower"],
	view: { yaw: -128, pitch: 6 },
	poseBody: (k) => ({
		pelvis: [
			0,
			mix(HANGING_PELVIS_HEIGHT, 1.59, k),
			mix(0, -0.08, getEased(k, 0, 0.8)),
		],
		turn: { pitch: mix(0, -10, k) },
		head: { pitch: mix(-4, 2, k) },
	}),
	placeLimbs: (k, torso) => ({
		l: {
			hand: [0.19, PULL_UP_BAR_HEIGHT, 0],
			elbow: mixVectors([0.3, -0.5, 1], [0.35, -1, 0.35], k),
			thumb: UNDERHAND,
			foot: [0.1, torso.hip.l.y - 0.4, torso.hip.l.z - 0.36],
			ankleBend: 65,
			knee: [0, -1, 1],
		},
	}),
	equipment: [
		...PULL_UP_STATION,
		{
			kind: "kneePad",
			place: ({ l }) => ({ at: [0, l.knee.y - 0.135, l.knee.z - 0.1] }),
		},
		{
			kind: "lever",
			place: ({ l }) => ({
				from: new Vector3(0, l.knee.y - 0.11, l.knee.z - 0.05),
				to: [0, 0.9, 0.75],
			}),
		},
		{
			kind: "lever",
			place: () => ({ from: new Vector3(0, 0, 0.75), to: [0, 0.9, 0.75] }),
		},
	],
};

export const MACHINES_EXERCISES: readonly FigureExercise[] = [
	seatedLegPress,
	seatedLegCurl,
	isoLateralRow,
	assistedChinUp,
	reverseFly,
	preacherCurl,
	tricepsExtension,
];
