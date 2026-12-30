/** Presses, pulls and arm work. How poses are written: see index.ts. */
import { Vector3 } from "three";
import type { Vec3 } from "../skeleton";
import { type FigureExercise, type LimbPose, mirrorVector } from "../solve";
import {
	BARBELL,
	FLAT_SHIN,
	FRONT_LEG,
	getCos,
	getEased,
	getGripCenter,
	getKneelingPelvis,
	getLiftedShoulder,
	getSin,
	getStraightArmHeight,
	HANGING_PELVIS_HEIGHT,
	KNEELING_LEG,
	LEFT_DUMBBELL,
	MAT,
	mix,
	mixVectors,
	NEUTRAL,
	OVERHAND,
	PULL_UP_BAR_HEIGHT,
	PULL_UP_STATION,
	RIGHT_DUMBBELL,
	UNDERHAND,
} from "./poseHelpers";

const PULLEY: Vec3 = [0, 2.12, 0.06];
/** In front and to the dumbbell side, so the band clears the front knee. */
const BAND_ANCHOR: Vec3 = [-1.3, 0.12, 0.95];

const STANDING = {
	foot: [0.11, 0.085, 0],
	footTurn: { yaw: 8 },
	knee: [0.1, 0, 1],
} satisfies Partial<LimbPose>;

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
		BARBELL,
	],
};

const inclineDumbbellPress: FigureExercise = {
	name: "Incline Bench Press (Dumbbell)",
	primary: ["chest", "front-delts"],
	secondary: ["triceps"],
	tempo: [1.4, 0.3, 1.0, 0.5],
	moves: ["Lower", "Press"],
	view: { yaw: 48, pitch: 16 },
	poseBody: () => ({
		pelvis: [0, 0.575, 0],
		turn: { pitch: -60 },
		head: { pitch: 6 },
	}),
	placeLimbs(k, torso) {
		const top = getStraightArmHeight(torso.shoulder.l, 0.17, -0.36, "up");
		return {
			l: {
				hand: [mix(0.17, 0.37, k), mix(top, 0.9, k), mix(-0.36, -0.3, k)],
				elbow: [0.8, -1, 0.4],
				thumb: OVERHAND,
				foot: [0.25, 0.085, 0.42],
				footTurn: { yaw: 16 },
				knee: [0.35, 1, 0.8],
			},
		};
	},
	equipment: [
		{ kind: "adjustableBench", angle: 30, place: () => ({ at: [0, 0, 0] }) },
		LEFT_DUMBBELL,
		RIGHT_DUMBBELL,
	],
};

const singleArmBenchPress: FigureExercise = {
	name: "Single Arm DB Bench Press",
	primary: ["chest"],
	secondary: ["front-delts", "triceps", "abs"],
	workingArm: "r",
	tempo: [1.4, 0.3, 1.0, 0.5],
	moves: ["Lower", "Press"],
	view: { yaw: -48, pitch: 22 },
	poseBody: () => ({
		pelvis: [0, 0.56, 0.16],
		turn: { pitch: -92 },
		spine: { pitch: -4 },
		head: { pitch: 6 },
	}),
	placeLimbs(k, torso) {
		const top = getStraightArmHeight(torso.shoulder.r, -0.19, -0.3, "up");
		const leg = {
			foot: [0.29, 0.085, 0.44],
			footTurn: { yaw: 18 },
			knee: [0.45, 1, 0.8],
		} satisfies Partial<LimbPose>;
		return {
			// The free hand rests on the stomach.
			l: {
				...leg,
				hand: [0.04, 0.705, 0.0],
				elbow: [1, -0.4, 0],
				thumb: [0, 0, -1],
			},
			r: {
				hand: [mix(-0.19, -0.39, k), mix(top, 0.71, k), mix(-0.3, -0.22, k)],
				elbow: [-0.75, -1, 0.55],
				thumb: mirrorVector(OVERHAND),
				foot: mirrorVector(leg.foot),
				footTurn: { yaw: -18 },
				knee: mirrorVector(leg.knee),
			},
		};
	},
	equipment: [
		{ kind: "bench", length: 1.25, place: () => ({ at: [0, 0, -0.24] }) },
		RIGHT_DUMBBELL,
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
		RIGHT_DUMBBELL,
		{ kind: "band", place: ({ l }) => ({ from: l.hand, to: BAND_ANCHOR }) },
		{
			kind: "anchor",
			place: () => ({ at: [BAND_ANCHOR[0], 0, BAND_ANCHOR[2]] }),
		},
	],
};

const arnoldPress: FigureExercise = {
	name: "Arnold Press (Dumbbell)",
	primary: ["front-delts", "side-delts"],
	secondary: ["triceps", "upper-back"],
	tempo: [1.3, 0.3, 1.6, 0.4],
	moves: ["Rotate and press", "Lower"],
	view: { yaw: 32, pitch: 8 },
	poseBody: () => ({ pelvis: [0, 0.575, 0], turn: { pitch: -10 } }),
	placeLimbs(k, torso) {
		const z = torso.shoulder.l.z;
		const top = getStraightArmHeight(
			getLiftedShoulder(torso.shoulder.l),
			0.2,
			z + 0.02,
			"up",
		);
		// Out to the sides half-way up, so the weights pass around the face.
		const open = getSin(180 * k);
		return {
			l: {
				hand: [
					mix(0.13, 0.2, k) + 0.15 * open,
					mix(1.09, top, k),
					mix(z + 0.24, z + 0.02, getEased(k, 0, 0.7)),
				],
				elbow: [0.15 + 1.2 * getEased(k, 0, 0.5), -0.8, 0.45],
				// Palms turn from facing the lifter to facing forwards.
				thumb: [getCos(180 * k), 0, -open],
				foot: [0.2, 0.085, 0.4],
				footTurn: { yaw: 12 },
				knee: [0.25, 1, 0.8],
			},
		};
	},
	equipment: [
		{ kind: "adjustableBench", angle: 80, place: () => ({ at: [0, 0, 0] }) },
		LEFT_DUMBBELL,
		RIGHT_DUMBBELL,
	],
};

const lateralRaise: FigureExercise = {
	name: "Lateral Raise (Dumbbell)",
	primary: ["side-delts"],
	secondary: ["front-delts", "upper-back"],
	tempo: [1.1, 0.3, 1.6, 0.4],
	moves: ["Raise", "Lower slowly"],
	view: { yaw: 24, pitch: 6 },
	poseBody: () => ({ pelvis: [0, 0.94, 0], turn: { pitch: 3 } }),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.l;
		const angle = mix(9, 86, k);
		// Elbows a little bent, arms a little in front of the body.
		const reach = 0.585;
		return {
			l: {
				hand: [
					x + reach * getSin(angle) * getCos(12),
					y - reach * getCos(angle),
					z + mix(0.03, reach * getSin(12), k),
				],
				elbow: mixVectors([0.3, 0, -1], [0, -0.3, -1], k),
				thumb: NEUTRAL,
				...STANDING,
			},
		};
	},
	equipment: [LEFT_DUMBBELL, RIGHT_DUMBBELL],
};

const hammerCurl: FigureExercise = {
	name: "Hammer Curl (Dumbbell)",
	primary: ["biceps"],
	secondary: ["forearms"],
	tempo: [1.1, 0.3, 1.5, 0.4],
	moves: ["Curl", "Lower"],
	view: { yaw: 52, pitch: 6 },
	poseBody: () => ({ pelvis: [0, 0.94, 0], turn: { pitch: 1 } }),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.l;
		// The forearm swings about an elbow that stays by the side.
		const angle = mix(8, 132, k);
		const elbow = { x: x + 0.04, y: y - 0.281, z: z - 0.02 };
		const foreArm = 0.325;
		return {
			l: {
				hand: [
					elbow.x,
					elbow.y - foreArm * getCos(angle),
					elbow.z + foreArm * getSin(angle),
				],
				elbow: [0.14, -0.3, -1],
				thumb: [0, getSin(angle), getCos(angle)],
				...STANDING,
			},
		};
	},
	equipment: [LEFT_DUMBBELL, RIGHT_DUMBBELL],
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

const chinUp: FigureExercise = {
	name: "Chin Up",
	primary: ["lats", "biceps"],
	secondary: ["upper-back", "rear-delts", "forearms"],
	tempo: [1.2, 0.3, 1.6, 0.4],
	moves: ["Pull", "Lower"],
	view: { yaw: -146, pitch: 4 },
	poseBody: (k) => ({
		pelvis: [
			0,
			mix(HANGING_PELVIS_HEIGHT, 1.59, k),
			mix(0, -0.1, getEased(k, 0, 0.8)),
		],
		turn: { pitch: mix(0, -14, k) },
		head: { pitch: mix(-4, 2, k) },
	}),
	placeLimbs: (k, torso) => ({
		l: {
			hand: [0.19, PULL_UP_BAR_HEIGHT, 0],
			elbow: mixVectors([0.3, -0.5, 1], [0.35, -1, 0.35], k),
			thumb: UNDERHAND,
			// Knees slightly bent, feet behind.
			foot: [0.07, torso.hip.l.y - 0.76, torso.hip.l.z - 0.2],
			footTurn: { pitch: 50 },
			knee: [0, 0, 1],
		},
	}),
	equipment: PULL_UP_STATION,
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

const singleArmRow: FigureExercise = {
	name: "Single Arm Row (Dumbbell)",
	primary: ["lats", "upper-back"],
	secondary: ["rear-delts", "biceps", "forearms"],
	workingArm: "r",
	tempo: [1.0, 0.35, 1.5, 0.4],
	moves: ["Pull to the hip", "Lower"],
	view: { yaw: -72, pitch: 12 },
	poseBody: () => ({
		pelvis: [0, 0.915, -0.02],
		turn: { pitch: 76 },
		head: { pitch: -14 },
	}),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.r;
		const bottom = getStraightArmHeight({ x, y, z }, -0.2, z, "down");
		return {
			// The left hand and knee hold the bench.
			l: {
				hand: [0.15, 0.495, 0.56],
				elbow: [0.6, 0, -1],
				thumb: NEUTRAL,
				foot: [0.12, 0.5, -0.32],
				footTurn: { pitch: 168 },
				knee: [0, -1, 0.6],
			},
			r: {
				hand: [mix(-0.2, -0.21, k), mix(bottom, 0.82, k), mix(z, 0.17, k)],
				elbow: [-0.25, 1, -0.7],
				thumb: NEUTRAL,
				foot: [-0.23, 0.085, 0.02],
				footTurn: { yaw: -10 },
				knee: [-0.2, 0, 1],
			},
		};
	},
	equipment: [
		{ kind: "bench", length: 1.25, place: () => ({ at: [0.13, 0, 0.13] }) },
		RIGHT_DUMBBELL,
	],
};

const overheadTricepsExtension: FigureExercise = {
	name: "Triceps Extension (Dumbbell)",
	primary: ["triceps"],
	secondary: ["abs"],
	tempo: [1.6, 0.35, 1.2, 0.4],
	moves: ["Lower behind the head", "Straighten"],
	view: { yaw: 68, pitch: 8 },
	poseBody: () => ({
		pelvis: [0, 0.565, 0],
		turn: { pitch: 2 },
		head: { pitch: 6 },
	}),
	placeLimbs(k, torso) {
		const { x, y, z } = getLiftedShoulder(torso.shoulder.l);
		// The elbow stays up beside the head while the forearm folds back.
		const angle = mix(6, 122, k);
		return {
			l: {
				hand: [
					0.035,
					y + 0.27 + 0.3 * getCos(angle),
					z + 0.045 - 0.3 * getSin(angle),
				],
				elbow: [0.35, 0.5, 1],
				thumb: [0, getSin(angle), getCos(angle)],
				foot: [0.2, 0.085, 0.42],
				footTurn: { yaw: 10 },
				knee: [x, 1, 0.8],
			},
		};
	},
	equipment: [
		{ kind: "bench", length: 1.1, place: () => ({ at: [0, 0, -0.2] }) },
		{
			kind: "dumbbell",
			// Upright, hanging from the palms under its top end.
			place: (joints) => ({
				at: getGripCenter(joints).add(new Vector3(0, -0.07, 0)),
				axis: new Vector3(0, 1, 0),
			}),
		},
	],
};

const curlToPress: FigureExercise = {
	name: "Tall-Kneeling Dumbbell Curl to Press",
	primary: ["biceps", "front-delts"],
	secondary: ["side-delts", "triceps", "forearms", "abs", "glutes"],
	tempo: [2.3, 0.35, 2.4, 0.4],
	moves: ["Curl, turn and press", "Lower the same way"],
	view: { yaw: 36, pitch: 6 },
	poseBody: () => ({ pelvis: getKneelingPelvis(0) }),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.l;
		const curl = mix(8, 146, getEased(k, 0, 0.5));
		const press = getEased(k, 0.45, 1);
		const top = getStraightArmHeight(
			getLiftedShoulder(torso.shoulder.l),
			0.2,
			z + 0.02,
			"up",
		);
		const curled: Vec3 = [
			x + 0.05,
			y - 0.281 - 0.325 * getCos(curl),
			z - 0.01 + 0.325 * getSin(curl),
		];
		// The palms turn from facing the shoulders to facing forwards.
		const turn = 180 * getEased(k, 0.4, 0.8);
		return {
			l: {
				hand: [
					mix(curled[0], 0.2, press) + 0.08 * getSin(180 * press),
					mix(curled[1], top, press),
					mix(curled[2], z + 0.02, press),
				],
				elbow: mixVectors([0.18, -0.4, -1], [1, -0.8, 0.3], press),
				thumb: [getCos(turn), 0, -getSin(turn)],
				...FLAT_SHIN,
			},
		};
	},
	equipment: [MAT, LEFT_DUMBBELL, RIGHT_DUMBBELL],
};

const externalRotationPress: FigureExercise = {
	name: "Half-Kneeling Dumbbell External Rotation to Press",
	primary: ["rear-delts", "side-delts"],
	secondary: ["front-delts", "triceps", "upper-back", "abs", "glutes"],
	workingArm: "r",
	tempo: [2.2, 0.35, 2.3, 0.4],
	moves: ["Rotate up, then press", "Lower, then rotate down"],
	view: { yaw: -52, pitch: 8 },
	poseBody: () => ({ pelvis: getKneelingPelvis(0) }),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.r;
		// First the forearm turns up about a still elbow, then the arm straightens.
		const turn = 90 * getEased(k, 0, 0.5);
		const press = getEased(k, 0.5, 1);
		const top = getStraightArmHeight(
			getLiftedShoulder(torso.shoulder.r),
			-0.23,
			z,
			"up",
		);
		return {
			l: {
				hand: [torso.shoulder.l.x + 0.57, y - 0.04, z + 0.05],
				elbow: [0, -0.7, -1],
				thumb: [0, 0, 1],
				...FRONT_LEG,
			},
			r: {
				hand: [
					mix(x - 0.283, -0.23, press),
					mix(y + 0.01 + 0.325 * getSin(turn), top, press),
					mix(z + 0.325 * getCos(turn), z, press),
				],
				elbow: mixVectors([-1, 0, 0], [-1, -0.5, 0.2], press),
				thumb: [1, 0, 0],
				foot: mirrorVector(KNEELING_LEG.foot),
				footTurn: KNEELING_LEG.footTurn,
				knee: KNEELING_LEG.knee,
			},
		};
	},
	equipment: [MAT, RIGHT_DUMBBELL],
};

export const UPPER_EXERCISES: readonly FigureExercise[] = [
	benchPress,
	inclineDumbbellPress,
	singleArmBenchPress,
	halfKneelingPress,
	arnoldPress,
	lateralRaise,
	hammerCurl,
	latPulldown,
	chinUp,
	invertedRow,
	singleArmRow,
	overheadTricepsExtension,
	curlToPress,
	externalRotationPress,
];
