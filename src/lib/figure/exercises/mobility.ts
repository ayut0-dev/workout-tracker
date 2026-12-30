/** Stretches and mobility drills. How poses are written: see index.ts. */
import { Vector3 } from "three";
import type { Vec3 } from "../skeleton";
import { type FigureExercise, type LimbPose, mirrorVector } from "../solve";
import {
	FLAT_SHIN,
	GOBLET_DUMBBELL,
	getArmOnHip,
	getCos,
	getEased,
	getGobletArm,
	getGripCenter,
	getKneelingPelvis,
	getSin,
	getSwungArm,
	getTiptoeHeight,
	getTrackValue,
	getTrackVector,
	HANGING_PELVIS_HEIGHT,
	KNEELING_LEG,
	MAT,
	mix,
	mixVectors,
	OVERHAND,
	PULL_UP_BAR_HEIGHT,
	PULL_UP_STATION,
} from "./poseHelpers";

/** Turns a bench to lie across, or a mat to follow a body lying sideways. */
const ACROSS = new Vector3(0, 0, 1);

/** Sitting on the floor. */
const SEATED_PELVIS: Vec3 = [0, 0.125, 0];

const hipSwitch: FigureExercise = {
	name: "90/90 Hip Switch",
	primary: ["glutes"],
	secondary: ["adductors", "abs"],
	tempo: [1.7, 0.7, 1.7, 0.7],
	sway: true,
	moves: ["Knees to the left", "Knees to the right"],
	view: { yaw: 28, pitch: 20 },
	poseBody: (k) => ({
		pelvis: SEATED_PELVIS,
		turn: { pitch: -20, yaw: 8 * k },
		spine: { pitch: 6, yaw: 8 * k },
		head: { pitch: 6 },
	}),
	placeLimbs(k, torso) {
		// The heels stay; both knees fall over the same way, a right angle each.
		const placeSide = (sign: 1 | -1): LimbPose => ({
			hand: [0.27 * sign, 0.055, torso.shoulder.l.z * 0.5 - 0.22],
			elbow: [0.4 * sign, 0, -1],
			thumb: [0, 0, 1],
			foot: [0.27 * sign, 0.075, 0.5],
			ankleBend: 12,
			knee: [getSin(86 * k), getCos(86 * k), 0],
		});
		return { l: placeSide(1), r: placeSide(-1) };
	},
	equipment: [MAT],
};

const hipHold: FigureExercise = {
	name: "90/90 Hip Hold",
	primary: ["glutes"],
	secondary: ["adductors", "lower-back"],
	workingLeg: "l",
	tempo: [1.8, 2.6, 1.6, 0.6],
	moves: ["Hinge over the front shin", "Sit tall"],
	view: { yaw: -48, pitch: 26 },
	poseBody(k) {
		const lean = mix(12, 44, k);
		return {
			pelvis: SEATED_PELVIS,
			turn: { pitch: lean },
			head: { pitch: -0.35 * lean },
		};
	},
	placeLimbs: (k) => ({
		// Shin across in front.
		l: {
			hand: [mix(0.26, 0.28, k), mix(0.17, 0.06, k), mix(0.36, 0.6, k)],
			elbow: [1, 0, -0.4],
			thumb: [-0.5, 0, 1],
			foot: [-0.05, 0.075, 0.5],
			ankleBend: 10,
			knee: [1, 0.02, 0.1],
		},
		// The other leg out to the side, its shin pointing back.
		r: {
			hand: [mix(-0.06, -0.14, k), mix(0.17, 0.06, k), mix(0.46, 0.66, k)],
			elbow: [-1, 0, -0.4],
			thumb: [0.5, 0, 1],
			foot: [-0.55, 0.075, -0.36],
			ankleBend: 25,
			knee: [-0.8, 0.05, 1],
		},
	}),
	equipment: [MAT],
};

const GREATEST_SECONDS = 9;
const greatestStretch: FigureExercise = {
	name: "World's Greatest Stretch",
	primary: ["glutes", "upper-back"],
	secondary: ["adductors", "hamstrings", "chest"],
	tempo: [GREATEST_SECONDS, 0, 0, 0],
	cycle: true,
	moves: ["Step up, elbow down, open", "Back to plank"],
	view: { yaw: -58, pitch: 14 },
	poseBody(k) {
		const t = k * GREATEST_SECONDS;
		const open = getTrackValue(t, GREATEST_OPENING);
		return {
			pelvis: getTrackVector(t, [
				[0, [0, 0.47, -0.42]],
				[0.4, [0, 0.47, -0.42]],
				[1.5, [0, 0.37, -0.4]],
				[2.6, [0, 0.34, -0.4]],
				[7, [0, 0.36, -0.4]],
				[8.2, [0, 0.47, -0.42]],
				[9, [0, 0.47, -0.42]],
			]),
			turn: {
				pitch: getTrackValue(t, [
					[0, 69],
					[0.4, 69],
					[1.5, 68],
					[2.6, 80],
					[3.4, 80],
					[4.6, 68],
					[7, 68],
					[8.2, 69],
					[9, 69],
				]),
			},
			spine: { yaw: -58 * open },
			head: { yaw: -42 * open, pitch: -12 * (1 - open) },
		};
	},
	placeLimbs(k, torso) {
		const t = k * GREATEST_SECONDS;
		const open = getTrackValue(t, GREATEST_OPENING);
		const planted: Vec3 = [-0.2, 0.05, 0.05];
		const inside: Vec3 = [-0.1, 0.07, 0.28];
		const low = getTrackVector(t, [
			[0, planted],
			[1.6, planted],
			[2.6, inside],
			[3.4, inside],
			[4.4, planted],
			[9, planted],
		]);
		const { x, y, z } = torso.shoulder.r;
		const raised: Vec3 = [x - 0.1, y + 0.58, z];
		// Out to the side on the way up, not through the chest.
		const swept = mixVectors(low, raised, open);
		return {
			l: {
				hand: [0.2, 0.05, 0.05],
				elbow: [0.6, 0, -1],
				thumb: [-0.6, 0, 0.8],
				foot: [0.09, 0.165, -1.22],
				footTurn: { pitch: 62 },
				knee: [0, -1, 0.3],
			},
			r: {
				hand: [swept[0] - 0.3 * getSin(180 * open), swept[1], swept[2]],
				elbow: mixVectors([-0.5, 0.1, -1], [-0.3, 0, -1], open),
				thumb: [0.6, 0, 0.8],
				foot: getTrackVector(t, [
					[0, [-0.09, 0.165, -1.22]],
					[0.4, [-0.09, 0.165, -1.22]],
					[0.95, [-0.25, 0.23, -0.55]],
					[1.5, [-0.31, 0.085, 0.02]],
					[7, [-0.31, 0.085, 0.02]],
					[7.6, [-0.25, 0.23, -0.55]],
					[8.2, [-0.09, 0.165, -1.22]],
					[9, [-0.09, 0.165, -1.22]],
				]),
				footTurn: {
					pitch: getTrackValue(t, [
						[0, 62],
						[0.4, 62],
						[1.4, 0],
						[7.1, 0],
						[8.2, 62],
						[9, 62],
					]),
				},
				knee: getTrackVector(t, [
					[0, [0, -1, 0.3]],
					[0.4, [0, -1, 0.3]],
					[0.7, [-0.7, 0, 1]],
					[1.5, [-0.4, 1, 0.6]],
					[7, [-0.4, 1, 0.6]],
					[7.9, [-0.7, 0, 1]],
					[8.2, [0, -1, 0.3]],
					[9, [0, -1, 0.3]],
				]),
			},
		};
	},
	equipment: [],
};
/** How far the chest has turned open, over the seconds of the stretch. */
const GREATEST_OPENING = [
	[0, 0],
	[4.4, 0],
	[5.4, 1],
	[6, 1],
	[7, 0],
	[9, 0],
] as const;

const ankleRocks: FigureExercise = {
	name: "Ankle Rocks",
	primary: ["calves"],
	secondary: ["quads"],
	workingLeg: "r",
	tempo: [1.3, 0.5, 1.2, 0.3],
	moves: ["Drive the knee forward", "Rock back"],
	view: { yaw: -72, pitch: 8 },
	poseBody: (k) => ({
		pelvis: getKneelingPelvis(mix(-4, 27, k)),
		turn: { pitch: mix(2, 7, k) },
	}),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.hip.r;
		return {
			l: { ...getArmOnHip(torso.hip.l), ...KNEELING_LEG },
			r: {
				// Resting on the front thigh.
				hand: [x - 0.03, mix(y + 0.13, y + 0.14, k), z + 0.3],
				elbow: [-1, -0.2, -0.6],
				thumb: [1, 0, 0.3],
				foot: [-0.12, 0.085, 0.4],
				footTurn: { yaw: -4 },
				knee: [-0.1, 1, 1],
			},
		};
	},
	equipment: [MAT],
};

const thoracicRotation: FigureExercise = {
	name: "Thoracic Rotation",
	primary: ["upper-back"],
	secondary: ["chest", "abs"],
	tempo: [2, 0.8, 1.8, 0.5],
	moves: ["Open", "Close"],
	view: { yaw: 22, pitch: 30 },
	// On the right side, head towards -X; the chest turns up and back.
	poseBody: (k) => ({
		pelvis: [0, 0.205, 0],
		turn: { roll: 90 },
		spine: { yaw: 66 * k },
		head: { yaw: 34 * k, roll: 8 * (1 - k) },
	}),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.l;
		const angle = mix(-6, 164, k);
		return {
			l: {
				hand: [
					x - 0.05 * k,
					Math.max(0.15, y + 0.57 * getSin(angle)),
					z + 0.57 * getCos(angle),
				],
				elbow: [1, 0.2, 0],
				thumb: [-1, 0, 0],
				foot: [0.42, 0.2, 0.36],
				ankleBend: 15,
				knee: [-0.6, 0, 1],
			},
			r: {
				hand: [-0.47, 0.055, 0.53],
				elbow: [1, 0, 0],
				thumb: [-1, 0, 0],
				foot: [0.42, 0.065, 0.36],
				ankleBend: 15,
				knee: [-0.6, 0, 1],
			},
		};
	},
	equipment: [
		{ kind: "mat", place: () => ({ at: [-0.1, 0, 0.1], axis: ACROSS }) },
	],
};

const wallSlide: FigureExercise = {
	name: "Wall Slide",
	primary: ["upper-back"],
	secondary: ["side-delts", "rear-delts", "abs"],
	tempo: [1.8, 0.4, 1.8, 0.4],
	moves: ["Slide up", "Slide down"],
	view: { yaw: 26, pitch: 6 },
	poseBody: () => ({ pelvis: [0, 0.9, 0], head: { pitch: 2 } }),
	placeLimbs: (k, torso) => ({
		l: {
			// Elbows and hands stay against the wall.
			hand: [
				mix(0.47, 0.3, k),
				torso.shoulder.l.y + mix(0.31, 0.53, k),
				torso.shoulder.l.z - 0.04,
			],
			elbow: [1, mix(-0.5, -1, k), -0.1],
			thumb: [-1, 0, 0],
			foot: [0.12, 0.085, 0.16],
			footTurn: { yaw: 6 },
			knee: [0.15, 0, 1],
		},
	}),
	equipment: [{ kind: "wall", place: () => ({ at: [0, 0, WALL_BEHIND] }) }],
};
const WALL_BEHIND = -0.125;

const deadHang: FigureExercise = {
	name: "Dead Hang",
	primary: ["forearms", "lats"],
	secondary: ["upper-back", "chest"],
	tempo: [2.4, 0.2, 2.6, 0.3],
	moves: ["Breathe in", "Breathe out"],
	view: { yaw: 38, pitch: 4 },
	poseBody: (k) => ({
		pelvis: [0, HANGING_PELVIS_HEIGHT + 0.008 * k, 0.006 * k],
		turn: { pitch: mix(1, -1.5, k) },
		spine: { pitch: mix(0, -2, k) },
		head: { pitch: -3 },
	}),
	placeLimbs: (_, torso) => ({
		l: {
			hand: [0.21, PULL_UP_BAR_HEIGHT, 0],
			elbow: [0.6, -0.2, -0.6],
			thumb: OVERHAND,
			foot: [0.07, torso.hip.l.y - 0.8, torso.hip.l.z - 0.12],
			footTurn: { pitch: 46 },
			knee: [0, 0, 1],
		},
	}),
	equipment: PULL_UP_STATION,
};

const doorwayStretch: FigureExercise = {
	name: "Doorway Chest Stretch",
	primary: ["chest"],
	secondary: ["front-delts", "biceps"],
	workingArm: "l",
	tempo: [1.8, 2.4, 1.6, 0.6],
	moves: ["Shift forward and turn away", "Ease off"],
	view: { yaw: 24, pitch: 8 },
	poseBody: (k) => ({
		pelvis: [mix(0.02, 0, k), mix(0.88, 0.87, k), mix(-0.1, 0.05, k)],
		turn: { yaw: mix(0, -14, k), pitch: 3 },
		spine: { yaw: mix(0, -8, k) },
		head: { yaw: mix(0, -8, k) },
	}),
	placeLimbs: (k, torso) => ({
		// The forearm stays flat on the near side of the frame.
		l: {
			hand: [0.49, 1.67, -0.105],
			elbow: [mix(0.8, 1, k), -1, -0.3],
			thumb: [-1, 0, 0],
			foot: [0.1, 0.085, 0.18],
			knee: [0.05, 0, 1],
		},
		r: {
			...getSwungArm(torso.shoulder.r, 2, { out: 0.08 }),
			foot: [-0.11, 0.12, -0.28],
			footTurn: { pitch: 16 },
			knee: [-0.05, 0, 1],
		},
	}),
	equipment: [{ kind: "doorway", place: () => ({ at: [0, 0, 0] }) }],
};

const benchLatStretch: FigureExercise = {
	name: "Bench Lat Stretch",
	primary: ["lats"],
	secondary: ["upper-back", "triceps"],
	workingArm: "l",
	tempo: [1.9, 2.4, 1.7, 0.6],
	moves: ["Sit back and sink", "Come up"],
	view: { yaw: 76, pitch: 12 },
	poseBody(k) {
		const [, y, z] = getKneelingPelvis(mix(-4, -46, k));
		return {
			// The hips also drift away from the working arm.
			pelvis: [mix(0, -0.07, k), y, z],
			turn: { pitch: mix(58, 84, k) },
			spine: { pitch: mix(4, -8, k) },
			head: { pitch: mix(0, 10, k) },
		};
	},
	placeLimbs: (_, torso) => ({
		l: {
			hand: [0.13, 0.505, 0.76],
			elbow: [0.7, -0.6, 0],
			thumb: [1, 0, 0],
			...FLAT_SHIN,
		},
		r: {
			// The other hand only helps to balance, on the thigh.
			hand: [torso.hip.r.x - 0.03, torso.hip.r.y - 0.02, torso.hip.r.z + 0.3],
			elbow: [-1, 0.2, -0.4],
			thumb: [1, 0, 0.3],
			foot: mirrorVector(FLAT_SHIN.foot),
			footTurn: FLAT_SHIN.footTurn,
			knee: FLAT_SHIN.knee,
		},
	}),
	equipment: [
		MAT,
		{ kind: "bench", place: () => ({ at: [0, 0, 0.78], axis: ACROSS }) },
	],
};

const benchThoracicExtension: FigureExercise = {
	name: "Bench Thoracic Extension",
	primary: ["upper-back"],
	secondary: ["lats", "triceps"],
	tempo: [1.8, 1.4, 1.7, 0.5],
	moves: ["Sit back, let the chest drop", "Come up"],
	view: { yaw: 72, pitch: 12 },
	poseBody(k) {
		return {
			pelvis: getKneelingPelvis(mix(-10, -46, k)),
			turn: { pitch: mix(62, 88, k) },
			spine: { pitch: mix(6, -16, k) },
			head: { pitch: mix(0, 14, k) },
		};
	},
	placeLimbs(k) {
		// The elbows rest on the edge while the forearms fold back over the head.
		const fold = mix(14, 62, k);
		return {
			l: {
				hand: [
					0.17,
					BENCH_ELBOW.y + 0.32 * getCos(fold),
					BENCH_ELBOW.z - 0.32 * getSin(fold),
				],
				elbow: [0.1, -0.7, 1],
				thumb: [1, 0, 0],
				...FLAT_SHIN,
			},
		};
	},
	equipment: [
		MAT,
		{ kind: "bench", place: () => ({ at: [0, 0, 0.52], axis: ACROSS }) },
		{
			kind: "dowel",
			length: 0.7,
			place: (joints) => ({ at: getGripCenter(joints) }),
		},
	],
};
const BENCH_ELBOW = { y: 0.505, z: 0.45 };

const couchStretch: FigureExercise = {
	name: "Couch Stretch",
	primary: ["quads"],
	secondary: ["glutes"],
	workingLeg: "l",
	tempo: [2, 2.6, 1.7, 0.6],
	moves: ["Tuck the hips and come up tall", "Ease off"],
	view: { yaw: 64, pitch: 8 },
	poseBody(k) {
		const lean = mix(36, 2, k);
		return {
			pelvis: getKneelingPelvis(mix(46, 27, k)),
			turn: { pitch: lean },
			head: { pitch: -0.5 * lean },
		};
	},
	placeLimbs(k, torso) {
		const { r: hip } = torso.hip;
		// The back shin stands up against the wall, laces on it.
		return {
			l: {
				...getArmOnHip(torso.hip.l),
				foot: [0.1, 0.478, -0.03],
				ankleBend: 72,
				knee: [0, -1, 0.4],
			},
			r: {
				hand: [hip.x - 0.03, hip.y + mix(0.13, 0.17, k), hip.z + 0.26],
				elbow: [-1, 0, -0.6],
				thumb: [1, 0, 0.3],
				foot: [-0.13, 0.085, 0.62],
				footTurn: { yaw: -4 },
				knee: [-0.1, 1, 0.8],
			},
		};
	},
	equipment: [
		{
			kind: "kneePad",
			length: 0.03,
			place: () => ({ at: [0.08, 0, 0.1] }),
		},
		{ kind: "wall", place: () => ({ at: [0, 0, -0.09] }) },
	],
};

const PAD_KNEE_HEIGHT = 0.135;
const weightedCouchStretch: FigureExercise = {
	name: "Weighted Couch Stretch",
	primary: ["quads"],
	secondary: ["glutes"],
	workingLeg: "l",
	tempo: [2, 0.6, 2, 0.5],
	moves: ["Rock into the stretch", "Rock back"],
	view: { yaw: 68, pitch: 8 },
	poseBody: (k) => ({
		pelvis: getKneelingPelvis(mix(8, 44, k), PAD_KNEE_HEIGHT),
		turn: { pitch: 4 },
	}),
	placeLimbs(_, torso) {
		const arm = getGobletArm(torso);
		return {
			l: {
				...arm,
				// The back foot is up on the bench.
				foot: [0.1, 0.505, -0.185],
				ankleBend: 66,
				knee: [0, -1, 0.4],
			},
			r: {
				hand: torso.getChestPoint([-0.045, 1.24, 0.2]),
				elbow: mirrorVector(arm.elbow),
				thumb: arm.thumb,
				foot: [-0.13, 0.085, 0.56],
				footTurn: { yaw: -4 },
				knee: [-0.1, 1, 0.8],
			},
		};
	},
	equipment: [
		{ kind: "kneePad", place: () => ({ at: [0.05, 0, 0.02] }) },
		{ kind: "bench", place: () => ({ at: [0, 0, -0.33], axis: ACROSS }) },
		GOBLET_DUMBBELL,
	],
};

const adductorRockback: FigureExercise = {
	name: "Adductor Rockback",
	primary: ["adductors"],
	secondary: ["glutes"],
	workingLeg: "l",
	tempo: [1.6, 0.8, 1.4, 0.3],
	moves: ["Hips back", "Rock forward"],
	view: { yaw: 42, pitch: 18 },
	poseBody: (k) => ({
		pelvis: getKneelingPelvis(mix(4, -42, k)),
		turn: { pitch: mix(80, 83, k) },
		head: { pitch: -14 },
	}),
	placeLimbs: () => ({
		// One leg straight out to the side, the foot flat.
		l: {
			hand: [0.18, 0.055, 0.42],
			elbow: [0.4, 0, -1],
			thumb: [-0.7, 0, 0.7],
			foot: [0.79, 0.085, -0.08],
			footTurn: { yaw: 6 },
			knee: [0, 1, 0.4],
		},
		r: {
			hand: [-0.18, 0.055, 0.42],
			elbow: [-0.4, 0, -1],
			thumb: [0.7, 0, 0.7],
			foot: mirrorVector(FLAT_SHIN.foot),
			footTurn: FLAT_SHIN.footTurn,
			knee: FLAT_SHIN.knee,
		},
	}),
	equipment: [],
};

const hamstringStretch: FigureExercise = {
	name: "Hamstring Stretch",
	primary: ["hamstrings"],
	secondary: ["calves", "glutes"],
	workingLeg: "l",
	tempo: [1.8, 2.4, 1.6, 0.6],
	moves: ["Hinge forward", "Stand tall"],
	view: { yaw: 66, pitch: 8 },
	poseBody(k) {
		const lean = mix(3, 47, k);
		return {
			pelvis: [0, 0.93, mix(0, -0.06, k)],
			turn: { pitch: lean },
			head: { pitch: -0.3 * lean },
		};
	},
	placeLimbs(k) {
		// The hands slide down the straight leg.
		const arm = {
			hand: [0.15, mix(0.88, 0.72, k), mix(0.2, 0.44, k)],
			elbow: [1, 0, -0.5],
			thumb: [-0.6, 0, 1],
		} satisfies Partial<LimbPose>;
		return {
			l: {
				...arm,
				foot: [0.09, 0.525, 0.64],
				ankleBend: -4,
				knee: [0, 1, 0.5],
			},
			r: {
				hand: [-0.02, arm.hand[1] + 0.01, arm.hand[2]],
				elbow: mirrorVector(arm.elbow),
				thumb: mirrorVector(arm.thumb),
				foot: [-0.1, 0.085, 0],
				footTurn: { yaw: -5 },
				knee: [-0.05, 0, 1],
			},
		};
	},
	equipment: [
		{ kind: "bench", place: () => ({ at: [0, 0, 0.66], axis: ACROSS }) },
	],
};

const kneeToWall: FigureExercise = {
	name: "Knee-to-Wall Ankle Stretch",
	primary: ["calves"],
	secondary: ["quads"],
	workingLeg: "l",
	tempo: [1.6, 2, 1.4, 0.5],
	moves: ["Knee to the wall", "Ease back"],
	view: { yaw: 118, pitch: 8 },
	poseBody: (k) => ({
		pelvis: [0, mix(0.84, 0.76, k), mix(-0.1, 0.03, k)],
		turn: { pitch: mix(6, 9, k) },
	}),
	placeLimbs: () => ({
		l: {
			hand: [0.19, 1.27, WALL_AHEAD - 0.05],
			elbow: [0.6, -1, 0],
			thumb: [-0.3, 1, 0],
			foot: [0.09, 0.085, 0.16],
			knee: [0.05, 0, 1],
		},
		r: {
			hand: [-0.19, 1.27, WALL_AHEAD - 0.05],
			elbow: [-0.6, -1, 0],
			thumb: [0.3, 1, 0],
			foot: [-0.11, getTiptoeHeight(34), -0.46],
			footTurn: { pitch: 34 },
			knee: [-0.05, 0, 1],
		},
	}),
	equipment: [
		{ kind: "wall", angle: 180, place: () => ({ at: [0, 0, WALL_AHEAD] }) },
	],
};
const WALL_AHEAD = 0.41;

const BENCH_KNEE = 0.51;
const adductorShift: FigureExercise = {
	name: "Bench-Straddle Kettlebell Adductor Shift",
	primary: ["adductors"],
	secondary: ["glutes", "quads", "hamstrings"],
	workingLeg: "l",
	tempo: [1.6, 0.6, 1.3, 0.4],
	moves: ["Sink down", "Drive back up"],
	view: { yaw: 22, pitch: 10 },
	poseBody: (k) => ({
		pelvis: [mix(0.02, -0.02, k), mix(0.88, 0.69, k), mix(0.02, -0.27, k)],
		turn: { pitch: mix(6, 24, k) },
		head: { pitch: mix(0, -14, k) },
	}),
	placeLimbs(k, torso) {
		const arms = {
			height: torso.shoulder.l.y - 0.555,
			z: torso.shoulder.l.z + mix(0.1, 0.06, k),
		};
		return {
			// Straight out to the side, foot flat.
			l: {
				hand: [0.04, arms.height, arms.z],
				elbow: [1, 0, -0.5],
				thumb: [-1, 0, 0],
				foot: [0.45, 0.085, 0],
				footTurn: { yaw: 6 },
				knee: [0, 0.4, 1],
			},
			// Knee and shin on the bench.
			r: {
				hand: [-0.04, arms.height, arms.z],
				elbow: [-1, 0, -0.5],
				thumb: [1, 0, 0],
				foot: [-0.27, BENCH_KNEE, -0.31],
				footTurn: { pitch: 165 },
				knee: [-0.2, -0.4, 1],
			},
		};
	},
	equipment: [
		{
			kind: "bench",
			length: 1.1,
			place: () => ({ at: [-0.27, 0, -0.18] }),
		},
		{
			kind: "hangingKettlebell",
			place: (joints) => ({ at: getGripCenter(joints) }),
		},
	],
};

const seatedHipRotation: FigureExercise = {
	name: "Seated Hip Rotation (Bench)",
	primary: ["glutes"],
	secondary: ["quads", "adductors"],
	workingLeg: "l",
	tempo: [0.95, 0.3, 0.95, 0.3],
	moves: ["Lift and swing out", "Back to the floor"],
	view: { yaw: 14, pitch: 8 },
	poseBody: (k) => ({
		pelvis: [0, 0.565, 0],
		turn: { roll: -2 * k },
		spine: { roll: 2 * k },
	}),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.hip.l;
		// The knee rises; the shin swings out beside it.
		const lift = mix(-2, 17, getEased(k, 0, 0.7));
		const swing = 52 * getEased(k, 0.2, 1);
		const knee = {
			x: x + mix(0.05, 0.02, k),
			y: y + 0.42 * getSin(lift),
			z: z + 0.41 * getCos(lift),
		};
		return {
			l: {
				hand: [knee.x + 0.01, knee.y + 0.085, knee.z - 0.1],
				elbow: [1, 0, -0.5],
				thumb: [-0.8, 0, 0.6],
				foot: [
					knee.x + 0.41 * getSin(swing),
					Math.max(0.085, knee.y - 0.41 * getCos(swing)),
					knee.z + 0.01,
				],
				ankleBend: 6 * k,
				knee: [-getSin(swing) * 0.2, 1, 1],
			},
			r: {
				hand: [-0.13, 0.61, 0.32],
				elbow: [-1, 0, -0.5],
				thumb: [0.8, 0, 0.6],
				foot: [-0.14, 0.085, 0.42],
				footTurn: { yaw: -5 },
				knee: [-0.1, 1, 0.8],
			},
		};
	},
	equipment: [
		{ kind: "bench", length: 1.2, place: () => ({ at: [0, 0, -0.48] }) },
	],
};

export const MOBILITY_EXERCISES: readonly FigureExercise[] = [
	hipSwitch,
	hipHold,
	greatestStretch,
	ankleRocks,
	thoracicRotation,
	wallSlide,
	deadHang,
	doorwayStretch,
	benchLatStretch,
	benchThoracicExtension,
	couchStretch,
	weightedCouchStretch,
	adductorRockback,
	hamstringStretch,
	kneeToWall,
	adductorShift,
	seatedHipRotation,
];
