/** Trunk work. How poses are written: see index.ts. */
import { Vector3 } from "three";
import type { Vec3 } from "../skeleton";
import {
	type Equipment,
	type FigureExercise,
	type LimbPose,
	mirrorVector,
} from "../solve";
import {
	FRONT_LEG,
	getCos,
	getGripCenter,
	getKneelingPelvis,
	getSin,
	getStraightArmHeight,
	HANGING_PELVIS_HEIGHT,
	KNEELING_LEG,
	MAT,
	mix,
	mixVectors,
	OVERHAND,
	PULL_UP_BAR_HEIGHT,
	PULL_UP_STATION,
} from "./poseHelpers";

/** Turns a tower to stand on the lifter's left or right. */
const TOWER_ON_LEFT = new Vector3(0, 0, -1);
const TOWER_ON_RIGHT = new Vector3(0, 0, 1);

/** Held at both ends. */
const ROPE: Equipment = {
	kind: "rope",
	length: 0.34,
	place: (joints) => ({
		at: getGripCenter(joints),
		axis: joints.l.hand.clone().sub(joints.r.hand),
	}),
};

const PALLOF_PULLEY = 1.05;

const hangingKneeRaise: FigureExercise = {
	name: "Hanging Knee Raise",
	primary: ["abs"],
	secondary: ["forearms", "lats"],
	tempo: [1.2, 0.35, 1.6, 0.4],
	moves: ["Curl the knees up", "Lower slowly"],
	view: { yaw: 58, pitch: 4 },
	// The pelvis tucks under while the chest stays up.
	poseBody: (k) => ({
		pelvis: [0, mix(HANGING_PELVIS_HEIGHT, 1.115, k), mix(0, 0.06, k)],
		turn: { pitch: mix(0, -34, k) },
		spine: { pitch: mix(0, 34, k) },
		head: { pitch: mix(-4, 8, k) },
	}),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.hip.l;
		const thigh = mix(4, 118, k);
		const shin = mix(-6, 6, k);
		return {
			l: {
				hand: [0.24, PULL_UP_BAR_HEIGHT, 0],
				elbow: [0.6, -0.2, -0.6],
				thumb: OVERHAND,
				foot: [
					x - 0.02,
					y - 0.42 * getCos(thigh) - 0.415 * getCos(shin),
					z + 0.42 * getSin(thigh) + 0.415 * getSin(shin),
				],
				footTurn: { pitch: mix(45, 25, k) },
				knee: [0, k, 1],
			},
		};
	},
	equipment: PULL_UP_STATION,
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

const pallofPress: FigureExercise = {
	name: "Pallof Press",
	primary: ["abs"],
	secondary: ["glutes", "chest", "front-delts"],
	tempo: [1.2, 0.8, 1.3, 0.4],
	moves: ["Press out", "Bring it back"],
	view: { yaw: -34, pitch: 12 },
	poseBody: () => ({ pelvis: [0, 0.9, -0.03], turn: { pitch: 4 } }),
	placeLimbs(k) {
		const z = mix(0.2, 0.55, k);
		const leg = {
			foot: [0.19, 0.085, 0],
			footTurn: { yaw: 8 },
			knee: [0.25, 0, 1],
		} satisfies Partial<LimbPose>;
		// One fist in front of the other on the handle.
		return {
			l: {
				...leg,
				hand: [0.045, 1.2, z],
				elbow: [0.7, -1, -0.2],
				thumb: [0, 1, 0],
			},
			r: {
				hand: [-0.045, 1.2, z],
				elbow: [-0.7, -1, -0.2],
				thumb: [0, 1, 0],
				foot: mirrorVector(leg.foot),
				footTurn: { yaw: -8 },
				knee: mirrorVector(leg.knee),
			},
		};
	},
	equipment: [
		{
			kind: "cableTower",
			length: 1.2,
			place: () => ({ at: [PALLOF_PULLEY, 0, 0.36], axis: TOWER_ON_LEFT }),
		},
		{
			kind: "cable",
			place: ({ l }) => ({ from: l.hand, to: [PALLOF_PULLEY, 1.2, 0.36] }),
		},
	],
};

const sidePlank: FigureExercise = {
	name: "Side Plank",
	primary: ["abs"],
	secondary: ["glutes", "side-delts"],
	tempo: [1.2, 2.6, 1.2, 0.5],
	moves: ["Lift and hold", "Lower"],
	view: { yaw: 16, pitch: 10 },
	// On the right elbow; the hips sag at the start and lift into a straight line.
	poseBody: (k) => ({
		pelvis: [mix(-0.03, -0.045, k), mix(0.2, 0.355, k), 0],
		turn: { roll: mix(68, 73, k) },
		spine: { roll: mix(-24, 0, k) },
		head: { roll: mix(10, 0, k) },
	}),
	placeLimbs(k, torso) {
		const { l: upperHip } = torso.hip;
		const shoulder = torso.shoulder.r;
		const roll = mix(84, 73, k);
		return {
			l: {
				hand: [upperHip.x - 0.08, upperHip.y + 0.115, 0.03],
				elbow: [-0.2, 1, 0.1],
				thumb: [0.4, 0, -1],
				foot: [0.775, mix(0.175, 0.19, k), 0.01],
				footTurn: { roll },
				knee: [0, 0, 1],
			},
			r: {
				hand: [shoulder.x + 0.02, 0.055, 0.31],
				elbow: [0, -1, -0.6],
				thumb: [0, 1, 0],
				foot: [0.74, 0.06, -0.01],
				footTurn: { roll },
				knee: [0, 0, 1],
			},
		};
	},
	equipment: [
		{
			kind: "mat",
			place: () => ({ at: [0.05, 0, 0.05], axis: TOWER_ON_LEFT }),
		},
	],
};

const CHOP_PULLEY: Vec3 = [-1.0, 2.05, 0.36];
const cableChop: FigureExercise = {
	name: "Half-Kneeling Cable Chop (Rope)",
	primary: ["abs"],
	secondary: ["glutes"],
	tempo: [1.1, 0.35, 1.6, 0.4],
	moves: ["Pull down and across", "Return slowly"],
	view: { yaw: 22, pitch: 8 },
	poseBody: (k) => ({
		pelvis: getKneelingPelvis(2),
		spine: { yaw: mix(-32, 34, k), pitch: mix(-2, 9, k) },
		head: { yaw: mix(-8, 8, k), pitch: mix(-6, 8, k) },
	}),
	placeLimbs(k) {
		const top: Vec3 = [-0.35, 1.27, 0.3];
		const bottom: Vec3 = [0.36, 0.66, 0.3];
		const middle = mixVectors(top, bottom, k);
		// Along an arc in front of the chest.
		const out = 0.13 * getSin(180 * k);
		const along = [0.075, -0.075, 0] as const;
		return {
			l: {
				hand: [middle[0] + along[0], middle[1] + along[1], middle[2] + out],
				elbow: [0.6, -1, 0],
				thumb: [-0.7, 0.7, 0],
				...KNEELING_LEG,
			},
			r: {
				hand: [middle[0] - along[0], middle[1] - along[1], middle[2] + out],
				elbow: [-0.6, -1, 0],
				thumb: [-0.7, 0.7, 0],
				foot: mirrorVector(FRONT_LEG.foot),
				footTurn: { yaw: -4 },
				knee: mirrorVector(FRONT_LEG.knee),
			},
		};
	},
	equipment: [
		MAT,
		{
			kind: "cableTower",
			length: CHOP_PULLEY[1],
			place: () => ({
				at: [CHOP_PULLEY[0], 0, CHOP_PULLEY[2]],
				axis: TOWER_ON_RIGHT,
			}),
		},
		ROPE,
		{ kind: "cable", place: ({ r }) => ({ from: r.hand, to: CHOP_PULLEY }) },
	],
};

const SIDE_BEND_PULLEY: Vec3 = [-1.15, 2.05, 0];
const cableSideBend: FigureExercise = {
	name: "Half-Kneeling Cable Overhead Side Bend",
	primary: ["abs"],
	secondary: ["lats", "front-delts", "glutes", "lower-back"],
	tempo: [1.6, 0.5, 1.5, 0.4],
	moves: ["Lean towards the cable", "Bend back up"],
	view: { yaw: 14, pitch: 6 },
	poseBody: (k) => ({
		pelvis: getKneelingPelvis(0),
		turn: { roll: mix(-1, 4, k) },
		spine: { roll: mix(-5, 26, k) },
		head: { roll: mix(0, 6, k) },
	}),
	placeLimbs: (_, torso) => ({
		// The hand near the cable is the lower one.
		l: {
			hand: torso.getChestPoint([0.09, 2.015, 0.02]),
			elbow: torso.getChestDirection([1, 0, 0.4]),
			thumb: torso.getChestDirection([-1, 0, 0]),
			...FRONT_LEG,
		},
		r: {
			hand: torso.getChestPoint([-0.17, 1.95, 0.03]),
			elbow: torso.getChestDirection([-1, 0, 0.5]),
			thumb: torso.getChestDirection([1, 0, 0]),
			foot: mirrorVector(KNEELING_LEG.foot),
			footTurn: KNEELING_LEG.footTurn,
			knee: KNEELING_LEG.knee,
		},
	}),
	equipment: [
		MAT,
		{
			kind: "cableTower",
			length: SIDE_BEND_PULLEY[1],
			place: () => ({
				at: [SIDE_BEND_PULLEY[0], 0, 0],
				axis: TOWER_ON_RIGHT,
			}),
		},
		ROPE,
		{
			kind: "cable",
			place: ({ r }) => ({ from: r.hand, to: SIDE_BEND_PULLEY }),
		},
	],
};

const STICK_GRIP = 0.4;
const tabletopWiper: FigureExercise = {
	name: "Tabletop Windshield Wiper (Block + Stick)",
	primary: ["abs"],
	secondary: ["adductors", "glutes", "upper-back"],
	tempo: [1.8, 0.45, 1.8, 0.45],
	sway: true,
	moves: ["Knees left, stick right", "Knees right, stick left"],
	view: { yaw: 30, pitch: 30 },
	poseBody: (k) => ({
		pelvis: [0, 0.135, 0.1],
		turn: { pitch: -90, twist: -24 * k },
		spine: { yaw: 24 * k },
		head: { pitch: 4 },
	}),
	placeLimbs(k, torso) {
		const hips = torso.hip.l.clone().add(torso.hip.r).multiplyScalar(0.5);
		const shoulders = torso.shoulder.l
			.clone()
			.add(torso.shoulder.r)
			.multiplyScalar(0.5);
		const x = getSin(68 * k);
		const y = getCos(68 * k);
		// The stick tips away from the knees until one hand is near the floor.
		const tilt = 50 * k;
		const center = {
			x: shoulders.x - 0.4 * getSin(tilt),
			y: shoulders.y + 0.4 * getCos(tilt),
		};
		const placeSide = (sign: 1 | -1): LimbPose => ({
			hand: [
				center.x + sign * STICK_GRIP * getCos(tilt),
				center.y + sign * STICK_GRIP * getSin(tilt),
				shoulders.z + 0.04,
			],
			elbow: [0.3 * sign, 0.2, 1],
			thumb: [-sign * getCos(tilt), -sign * getSin(tilt), 0],
			foot: [
				hips.x + x * 0.41 + y * 0.115 * sign,
				hips.y + y * 0.41 - x * 0.115 * sign,
				hips.z + 0.4,
			],
			footTurn: { pitch: 5, roll: -68 * k },
			knee: [x, y, 0.12],
		});
		return { l: placeSide(1), r: placeSide(-1) };
	},
	equipment: [
		MAT,
		{
			kind: "dowel",
			length: 1.15,
			place: (joints) => ({
				at: getGripCenter(joints),
				axis: joints.l.hand.clone().sub(joints.r.hand),
			}),
		},
		{
			kind: "block",
			place: ({ l, r }) => ({
				at: l.knee.clone().add(r.knee).multiplyScalar(0.5),
				axis: l.knee.clone().sub(r.knee),
			}),
		},
	],
};

export const CORE_EXERCISES: readonly FigureExercise[] = [
	hangingKneeRaise,
	windshieldWiper,
	pallofPress,
	sidePlank,
	cableChop,
	cableSideBend,
	tabletopWiper,
];
