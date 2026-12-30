/** Jumps, carries and the bike. How poses are written: see index.ts. */
import { Vector3 } from "three";
import type { Vec3 } from "../skeleton";
import {
	type Equipment,
	type FigureExercise,
	type LimbPose,
	mirrorLimb,
	type Torso,
} from "../solve";
import {
	getArmOnHip,
	getCos,
	getEased,
	getSin,
	getSwungArm,
	getTiptoeHeight,
	getTrackValue,
	getTrackVector,
	mix,
	RIGHT_DUMBBELL,
} from "./poseHelpers";

/** Both feet of a jump: planted, on the toes, or in the air. */
function placeJumpFoot(
	height: number,
	z = 0,
): Pick<LimbPose, "foot" | "footTurn" | "knee"> {
	const pitch = 48 * getEased(height, 0, 0.12);
	return {
		foot: [0.12, Math.max(0.085 + height, getTiptoeHeight(pitch)), z],
		footTurn: { pitch, yaw: 6 },
		knee: [0.12, 0, 1],
	};
}

const VERTICAL_JUMP_SECONDS = 3.4;
const verticalJump: FigureExercise = {
	name: "Vertical Jump",
	primary: ["quads", "glutes"],
	secondary: ["calves", "hamstrings"],
	tempo: [VERTICAL_JUMP_SECONDS, 0, 0, 0],
	cycle: true,
	moves: ["Dip and jump", "Land softly"],
	view: { yaw: 52, pitch: 6 },
	poseBody(k) {
		const t = k * VERTICAL_JUMP_SECONDS;
		const pitch = getTrackValue(t, [
			[0, 2],
			[0.6, 42],
			[0.95, 4],
			[1.6, 4],
			[2, 36],
			[2.8, 2],
			[3.4, 2],
		]);
		return {
			pelvis: [
				0,
				getTrackValue(t, [
					[0, 0.94],
					[0.6, 0.66],
					[0.95, 1.02],
					[1.27, 1.36],
					[1.6, 0.99],
					[2, 0.64],
					[2.8, 0.94],
					[3.4, 0.94],
				]),
				-0.0045 * pitch,
			],
			turn: { pitch },
			head: { pitch: -0.5 * pitch },
		};
	},
	placeLimbs(k, torso) {
		const t = k * VERTICAL_JUMP_SECONDS;
		const height = getTrackValue(t, [
			[0, 0],
			[0.75, 0],
			[0.95, 0.1],
			[1.27, 0.45],
			[1.6, 0.07],
			[1.72, 0],
			[3.4, 0],
		]);
		const swing = getTrackValue(t, [
			[0, 8],
			[0.5, -45],
			[1.05, 160],
			[1.3, 160],
			[2, 35],
			[2.8, 8],
			[3.4, 8],
		]);
		return {
			l: { ...getSwungArm(torso.shoulder.l, swing), ...placeJumpFoot(height) },
		};
	},
	equipment: [],
};

const BROAD_JUMP_SECONDS = 5.6;
/** Half of how far it jumps. */
const BROAD_JUMP_REACH = 0.55;
const broadJump: FigureExercise = {
	name: "Broad Jump",
	primary: ["glutes", "quads"],
	secondary: ["hamstrings", "calves"],
	tempo: [BROAD_JUMP_SECONDS, 0, 0, 0],
	cycle: true,
	moves: ["Jump out", "Walk back"],
	view: { yaw: 74, pitch: 8 },
	poseBody(k) {
		const t = k * BROAD_JUMP_SECONDS;
		const pitch = getTrackValue(t, [
			[0, 2],
			[0.65, 48],
			[1, 26],
			[1.3, 14],
			[1.6, 24],
			[2, 38],
			[2.5, 36],
			[3.2, 2],
			[5.6, 2],
		]);
		return {
			pelvis: getTrackVector(t, [
				[0, [0, 0.93, -BROAD_JUMP_REACH]],
				[0.65, [0, 0.65, -BROAD_JUMP_REACH - 0.17]],
				[1, [0, 0.91, -BROAD_JUMP_REACH + 0.28]],
				[1.3, [0, 1.02, 0.02]],
				[1.6, [0, 0.8, BROAD_JUMP_REACH - 0.27]],
				[2, [0, 0.62, BROAD_JUMP_REACH - 0.17]],
				[2.5, [0, 0.62, BROAD_JUMP_REACH - 0.17]],
				[3.2, [0, 0.93, BROAD_JUMP_REACH]],
				[3.9, [0, 0.84, 0.17]],
				[4.6, [0, 0.84, -0.3]],
				[5.2, [0, 0.93, -BROAD_JUMP_REACH]],
				[5.6, [0, 0.93, -BROAD_JUMP_REACH]],
			]),
			turn: { pitch },
			head: { pitch: -0.5 * pitch },
		};
	},
	placeLimbs(k, torso) {
		const t = k * BROAD_JUMP_SECONDS;
		const height = getTrackValue(t, [
			[0, 0],
			[0.8, 0],
			[1, 0.09],
			[1.3, 0.28],
			[1.6, 0.03],
			[1.7, 0],
			[5.6, 0],
		]);
		const swing = getTrackValue(t, [
			[0, 8],
			[0.55, -50],
			[1.1, 130],
			[1.4, 95],
			[2, 70],
			[2.5, 60],
			[3.2, 8],
			[5.6, 8],
		]);
		const leap = getTrackValue(t, [
			[0, -BROAD_JUMP_REACH],
			[0.95, -BROAD_JUMP_REACH],
			[1.6, BROAD_JUMP_REACH],
			[2, BROAD_JUMP_REACH],
		]);
		// Back in three steps: right, left, right.
		const placeFoot = (step: number, lift: number) => {
			const { foot, ...rest } = placeJumpFoot(height, leap + step);
			return {
				...rest,
				foot: [foot[0], foot[1] + lift, foot[2]],
			} satisfies Partial<LimbPose>;
		};
		const left = placeFoot(
			-2 * BROAD_JUMP_REACH * getEased(t, 3.9, 4.6),
			0.07 * getSin(180 * getEased(t, 3.9, 4.6)),
		);
		const right = placeFoot(
			-BROAD_JUMP_REACH * (getEased(t, 3.2, 3.9) + getEased(t, 4.6, 5.2)),
			0.07 *
				(getSin(180 * getEased(t, 3.2, 3.9)) +
					getSin(180 * getEased(t, 4.6, 5.2))),
		);
		return {
			l: { ...getSwungArm(torso.shoulder.l, swing), ...left },
			r: mirrorLimb({
				...mirrorLimb({
					...getSwungArm(torso.shoulder.r, swing),
					...left,
				}),
				...right,
			}),
		};
	},
	equipment: [],
};

const DROP_SECONDS = 6;
const BOX_HEIGHT = 0.3;
const dropAndStick: FigureExercise = {
	name: "Drop and Stick",
	primary: ["quads", "glutes"],
	secondary: ["calves", "hamstrings"],
	tempo: [DROP_SECONDS, 0, 0, 0],
	cycle: true,
	moves: ["Step off and stick", "Step back up"],
	view: { yaw: 62, pitch: 8 },
	poseBody(k) {
		const t = k * DROP_SECONDS;
		const pitch = getTrackValue(t, [
			[0, 2],
			[0.9, 6],
			[1.2, 14],
			[1.6, 38],
			[3, 38],
			[3.7, 3],
			[4.4, 16],
			[5.4, 2],
			[6, 2],
		]);
		return {
			pelvis: getTrackVector(t, [
				[0, [0, 0.93 + BOX_HEIGHT, -0.5]],
				[0.7, [0, 0.86 + BOX_HEIGHT, -0.34]],
				[0.95, [0, 1.09, -0.17]],
				[1.2, [0, 0.86, -0.03]],
				[1.6, [0, 0.6, -0.17]],
				[3, [0, 0.6, -0.17]],
				[3.7, [0, 0.93, 0]],
				[4.35, [0, 0.89, -0.14]],
				[4.65, [0, 0.9, -0.24]],
				[5.3, [0, 0.93 + BOX_HEIGHT, -0.5]],
				[6, [0, 0.93 + BOX_HEIGHT, -0.5]],
			]),
			turn: { pitch },
			head: { pitch: -0.5 * pitch },
		};
	},
	placeLimbs(k, torso) {
		const t = k * DROP_SECONDS;
		const onBox: Vec3 = [0.11, 0.085 + BOX_HEIGHT, -0.5];
		const onFloor: Vec3 = [0.13, 0.085, 0];
		const above: Vec3 = [0.12, 0.2 + BOX_HEIGHT, -0.24];
		const airborne: Vec3 = [0.13, 0.17, -0.04];
		const swing = getTrackValue(t, [
			[0, 8],
			[1.1, 45],
			[1.6, 55],
			[3, 55],
			[3.7, 8],
			[6, 8],
		]);
		const flat = getTrackValue(t, [
			[0, 0],
			[0.85, 0],
			[1.08, 28],
			[1.26, 0],
			[6, 0],
		]);
		const placeSide = (shoulder: Vector3, foot: Vec3): LimbPose => ({
			...getSwungArm(shoulder, swing),
			foot: [foot[0], Math.max(foot[1], getTiptoeHeight(flat)), foot[2]],
			footTurn: { pitch: flat, yaw: 5 },
			knee: [0.12, 0, 1],
		});
		const left = getTrackVector(t, [
			[0, onBox],
			[0.25, onBox],
			[0.7, [0.12, 0.09 + BOX_HEIGHT, -0.06]],
			[1.08, airborne],
			[1.22, onFloor],
			[3.7, onFloor],
			[4.05, above],
			[4.35, onBox],
			[6, onBox],
		]);
		const right = getTrackVector(t, [
			[0, onBox],
			[0.72, onBox],
			[0.9, [0.12, 0.1 + BOX_HEIGHT, -0.26]],
			[1.08, airborne],
			[1.22, onFloor],
			[4.6, onFloor],
			[4.95, above],
			[5.3, onBox],
			[6, onBox],
		]);
		const { x, y, z } = torso.shoulder.r;
		return {
			l: placeSide(torso.shoulder.l, left),
			r: mirrorLimb(placeSide(new Vector3(-x, y, z), right)),
		};
	},
	equipment: [
		{
			kind: "box",
			length: BOX_HEIGHT,
			place: () => ({ at: [0, 0, -0.5] }),
		},
	],
};

const BOUND_SECONDS = 3;
const HALF_BOUND = BOUND_SECONDS / 2;
/** How far the landing foot is from the middle. */
const BOUND_FOOT = 0.42;
const lateralBound: FigureExercise = {
	name: "Lateral Bound",
	primary: ["glutes", "quads"],
	secondary: ["adductors", "calves", "hamstrings"],
	tempo: [BOUND_SECONDS, 0, 0, 0],
	cycle: true,
	moves: ["Bound to the right", "Bound to the left"],
	view: { yaw: 10, pitch: 8 },
	poseBody(k) {
		const t = (k * BOUND_SECONDS) % HALF_BOUND;
		const side = k < 0.5 ? 1 : -1;
		const x = getTrackValue(t, [
			[0, 0.37],
			[0.4, 0.33],
			[0.7, 0.16],
			[1.05, -0.24],
			[1.3, -0.37],
			[1.5, -0.37],
		]);
		const y = getTrackValue(t, [
			[0, 0.8],
			[0.4, 0.71],
			[0.7, 0.9],
			[0.88, 0.97],
			[1.05, 0.88],
			[1.3, 0.73],
			[1.5, 0.8],
		]);
		return {
			pelvis: [side * x, y, -0.06],
			turn: {
				pitch: 22,
				roll:
					side *
					getTrackValue(t, [
						[0, 0],
						[0.6, 9],
						[1.1, -4],
						[1.5, 0],
					]),
			},
			head: { pitch: -10 },
		};
	},
	placeLimbs(k, torso) {
		// The right side does half a cycle later what the left side does.
		const placeSide = (shoulder: Vector3, share: number): LimbPose => {
			const t = (share % 1) * BOUND_SECONDS;
			const planted: Vec3 = [BOUND_FOOT, 0.085, 0];
			const tucked: Vec3 = [-0.12, 0.33, -0.3];
			const swing = getTrackValue(t, [
				[0, -25],
				[0.4, -45],
				[0.95, 45],
				[1.5, 50],
				[1.9, 40],
				[2.5, -10],
				[3, -25],
			]);
			const pitch = getTrackValue(t, [
				[0, 0],
				[0.42, 0],
				[0.62, 38],
				[0.78, 45],
				[1.4, 55],
				[2, 50],
				[2.5, 0],
				[3, 0],
			]);
			const [x, y, z] = getTrackVector(t, [
				[0, planted],
				[0.58, planted],
				[0.78, [0.36, 0.2, -0.03]],
				[1.1, [0.02, 0.33, -0.2]],
				[1.5, tucked],
				[1.95, tucked],
				[2.3, [0.24, 0.24, -0.1]],
				[2.55, planted],
				[3, planted],
			]);
			return {
				...getSwungArm(shoulder, swing, {
					reach: 0.44,
					out: 0.1,
					side: 1,
				}),
				foot: [x, Math.max(y, getTiptoeHeight(pitch)), z],
				footTurn: { pitch },
				knee: [0.1, 0, 1],
			};
		};
		const { x, y, z } = torso.shoulder.r;
		return {
			l: placeSide(torso.shoulder.l, k),
			r: mirrorLimb(placeSide(new Vector3(-x, y, z), k + 0.5)),
		};
	},
	equipment: [],
};

const pogoJump: FigureExercise = {
	name: "Pogo Jump",
	primary: ["calves"],
	secondary: ["quads"],
	tempo: [0.75, 0, 0, 0],
	cycle: true,
	moves: ["Bounce", "Land"],
	view: { yaw: 48, pitch: 6 },
	poseBody: (k) => ({ pelvis: [0, 0.985 + getPogoRise(k), 0.01] }),
	placeLimbs(k, torso) {
		const rise = getPogoRise(k);
		// In the air above zero, the ankles giving a little below it.
		const pitch = mix(24, 40, getEased(rise, -0.035, 0.02));
		return {
			l: {
				...getArmOnHip(torso.hip.l),
				foot: [0.09, getTiptoeHeight(pitch) + Math.max(0, rise), 0],
				footTurn: { pitch, yaw: 4 },
				knee: [0.1, 0, 1],
			},
		};
	},
	equipment: [],
};

function getPogoRise(k: number): number {
	const contact = 0.36;
	if (k < contact) return -0.035 * getSin((180 * k) / contact);
	const u = (k - contact) / (1 - contact);
	return 0.52 * u * (1 - u);
}

/** Ankle of a walking left leg over one stride (two steps), on ground that passes by. */
const STEP_REACH = 0.27;
const STANCE_SHARE = 0.6;
/** Ground covered in one stride. */
const STRIDE = (2 * STEP_REACH) / STANCE_SHARE;
function placeWalkingLeg(
	share: number,
): Pick<LimbPose, "foot" | "footTurn" | "knee"> {
	const phase = share % 1;
	const heelRise =
		getEased(phase, 0.42, 0.66) * (1 - getEased(phase, 0.66, 0.9));
	const toeRise = getEased(phase, 0.85, 1) + 1 - getEased(phase, 0, 0.1);
	const swing = getEased(phase, STANCE_SHARE, 1);
	const z =
		phase < STANCE_SHARE
			? STEP_REACH - STRIDE * phase
			: mix(-STEP_REACH, STEP_REACH, swing);
	return {
		foot: [0.09, 0.085 + 0.1 * heelRise + 0.05 * getSin(180 * swing), z],
		footTurn: { pitch: 42 * heelRise - 16 * Math.min(1, toeRise) },
		knee: [0.05, 0, 1],
	};
}

const WALKING_STRIPES: Equipment = {
	kind: "stripes",
	place: (_, k) => ({ at: [0, 0, 0.45 * (1 - ((2 * k) % 1)) - 0.225] }),
};

const suitcaseCarry: FigureExercise = {
	name: "Suitcase Carry",
	primary: ["abs", "forearms"],
	secondary: ["glutes", "upper-back", "lower-back"],
	tempo: [1.35, 0, 0, 0],
	cycle: true,
	moves: ["Step", "Step"],
	view: { yaw: -38, pitch: 8 },
	poseBody: (k) => ({
		pelvis: [
			0.012 * getSin(360 * k),
			0.905 + 0.014 * getCos(720 * (k - 0.3)),
			0,
		],
		turn: { pitch: 2, yaw: -4 * getCos(360 * k) },
		spine: { yaw: 6 * getCos(360 * k) },
	}),
	placeLimbs: (k, torso) => ({
		l: {
			...getSwungArm(torso.shoulder.l, 4 - 20 * getCos(360 * k), {
				out: 0.09,
			}),
			...placeWalkingLeg(k),
		},
		r: {
			...getSwungArm(torso.shoulder.r, 2, { reach: 0.59, out: 0.1 }),
			...getMirroredLeg(placeWalkingLeg(k + 0.5)),
		},
	}),
	equipment: [RIGHT_DUMBBELL, WALKING_STRIPES],
};

function getMirroredLeg(
	leg: Pick<LimbPose, "foot" | "footTurn" | "knee">,
): Pick<LimbPose, "foot" | "footTurn" | "knee"> {
	const { foot, footTurn, knee } = mirrorLimb({
		hand: [0, 0, 0],
		elbow: [0, 0, 0],
		thumb: [0, 0, 0],
		...leg,
	});
	return { foot, knee, footTurn: footTurn ?? {} };
}

/** A knee lifted to hip height and back within half the cycle. */
function placeMarchingLeg(
	share: number,
	hip: Vector3,
): Pick<LimbPose, "foot" | "footTurn" | "knee"> {
	const phase = share % 1;
	const lift = phase < 0.5 ? getSin(360 * phase) ** 2 : 0;
	const thigh = 84 * lift;
	const pitch = 14 * getSin(180 * lift);
	const raised: Vec3 = [
		0.1,
		hip.y - 0.42 * getCos(thigh) - 0.415,
		0.42 * getSin(thigh),
	];
	return {
		foot: [
			0.1,
			Math.max(
				mix(0.085, raised[1], getEased(lift, 0, 0.2)),
				getTiptoeHeight(pitch),
			),
			raised[2],
		],
		footTurn: { pitch },
		knee: [0.05, 0, 1],
	};
}

const suitcaseMarch: FigureExercise = {
	name: "Suitcase March",
	primary: ["abs", "quads"],
	secondary: ["forearms", "glutes", "lower-back"],
	tempo: [2.6, 0, 0, 0],
	cycle: true,
	moves: ["Left knee up", "Right knee up"],
	view: { yaw: -26, pitch: 6 },
	poseBody: (k) => ({ pelvis: [-0.025 * getSin(360 * k), 0.93, 0] }),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.l;
		return {
			l: {
				hand: [x + 0.58, y - 0.06, z + 0.03],
				elbow: [0, -0.6, -1],
				thumb: [0, 0, 1],
				...placeMarchingLeg(k, torso.hip.l),
			},
			r: {
				...getSwungArm(torso.shoulder.r, 2, { reach: 0.585, out: 0.12 }),
				...getMirroredLeg(placeMarchingLeg(k + 0.5, torso.hip.r)),
			},
		};
	},
	equipment: [RIGHT_DUMBBELL],
};

const wallKneeDrive: FigureExercise = {
	name: "Wall Knee Drive",
	primary: ["quads", "glutes", "abs"],
	secondary: ["calves", "hamstrings"],
	workingLeg: "r",
	tempo: [0.7, 0.45, 0.9, 0.35],
	moves: ["Drive the knee up", "Swing it back"],
	view: { yaw: -112, pitch: 8 },
	poseBody: () => ({
		pelvis: [0, 0.865, -0.02],
		turn: { pitch: 33 },
		head: { pitch: -14 },
	}),
	placeLimbs(k, torso) {
		const { x, y, z } = torso.hip.r;
		const thigh = mix(-52, 88, k);
		const shin = mix(-78, 8, k) - 30 * getSin(180 * k);
		return {
			l: {
				hand: [0.2, 1.33, SPRINT_WALL - 0.05],
				elbow: [0.5, -1, 0],
				thumb: [-0.3, 1, 0],
				foot: [0.09, getTiptoeHeight(48), -0.5],
				footTurn: { pitch: 48 },
				knee: [0, 0.3, 1],
			},
			r: {
				hand: [-0.2, 1.33, SPRINT_WALL - 0.05],
				elbow: [-0.5, -1, 0],
				thumb: [0.3, 1, 0],
				foot: [
					x,
					y - 0.42 * getCos(thigh) - 0.41 * getCos(shin),
					z + 0.42 * getSin(thigh) + 0.41 * getSin(shin),
				],
				ankleBend: mix(35, 0, k),
				knee: [0, getSin(thigh), getCos(thigh)],
			},
		};
	},
	equipment: [
		{
			kind: "wall",
			angle: 180,
			place: () => ({ at: [0, 0, SPRINT_WALL] }),
		},
	],
};
const SPRINT_WALL = 0.78;

const CRANK: Vec3 = [0, 0.34, 0.2];
const CRANK_LENGTH = 0.165;
/** Pedal and crank positions for a side; the left pedal starts at the top and moves forwards. */
function getPedal(side: 1 | -1, k: number): Vec3 {
	const angle = 360 * k + (side === 1 ? 0 : 180);
	return [
		0.1 * side,
		CRANK[1] + CRANK_LENGTH * getCos(angle),
		CRANK[2] + CRANK_LENGTH * getSin(angle),
	];
}
function placeRidingLeg(
	side: 1 | -1,
	k: number,
): Pick<LimbPose, "foot" | "footTurn" | "knee"> {
	const [x, y, z] = getPedal(side, k);
	const pitch = 14 - 10 * getCos(360 * k + (side === 1 ? 0 : 180));
	return {
		// The ball of the foot is on the pedal.
		foot: [x, y + 0.075 + 0.0023 * pitch, z - 0.125],
		footTurn: { pitch },
		knee: [0.05 * side, 0.4, 1],
	};
}
const BIKE: readonly Equipment[] = [
	{ kind: "bike", place: () => ({ at: [0, 0, 0] }) },
	...([1, -1] as const).flatMap((side): Equipment[] => [
		{ kind: "pedal", place: (_, k) => ({ at: getPedal(side, k) }) },
		{
			kind: "lever",
			place: (_, k) => {
				const [, y, z] = getPedal(side, k);
				return {
					from: new Vector3(0.045 * side, CRANK[1], CRANK[2]),
					to: [0.045 * side, y, z],
				};
			},
		},
	]),
];

function buildRide(
	lean: number,
	placeHand: (torso: Torso) => Pick<LimbPose, "hand" | "elbow" | "thumb">,
): Pick<
	FigureExercise,
	"cycle" | "moves" | "poseBody" | "placeLimbs" | "equipment"
> {
	return {
		cycle: true,
		moves: ["Left foot down", "Right foot down"],
		poseBody: (k) => ({
			pelvis: [0, 1.0, -0.22],
			turn: { pitch: lean, roll: 1.5 * getSin(360 * k) },
			head: { pitch: -0.6 * lean },
		}),
		placeLimbs(k, torso) {
			const arm = placeHand(torso);
			const right = mirrorLimb({ ...arm, foot: [0, 0, 0], knee: [0, 0, 0] });
			return {
				l: { ...arm, ...placeRidingLeg(1, k) },
				r: { ...right, ...placeRidingLeg(-1, k) },
			};
		},
		equipment: BIKE,
	};
}

const bikeSprint: FigureExercise = {
	name: "Bike Sprint",
	primary: ["quads", "glutes"],
	secondary: ["hamstrings", "calves"],
	tempo: [0.55, 0, 0, 0],
	view: { yaw: 66, pitch: 8 },
	...buildRide(48, () => ({
		hand: [0.2, 1.115, 0.6],
		elbow: [0.7, -1, -0.3],
		thumb: [-0.2, 0.3, 1],
	})),
};

const easyCardio: FigureExercise = {
	name: "Easy Cardio",
	primary: ["quads"],
	secondary: ["glutes", "hamstrings", "calves"],
	tempo: [1.15, 0, 0, 0],
	view: { yaw: 40, pitch: 8 },
	...buildRide(28, () => ({
		hand: [0.17, 1.105, 0.46],
		elbow: [0.5, -1, -0.3],
		thumb: [-1, 0, 0.1],
	})),
};

export const CONDITIONING_EXERCISES: readonly FigureExercise[] = [
	verticalJump,
	broadJump,
	dropAndStick,
	lateralBound,
	pogoJump,
	suitcaseCarry,
	suitcaseMarch,
	wallKneeDrive,
	bikeSprint,
	easyCardio,
];
