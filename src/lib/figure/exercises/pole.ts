/** The stretch pole warm-up, lying on a long foam roller. How poses are written: see index.ts. */
import { Vector3 } from "three";
import type { Vec3 } from "../skeleton";
import {
	type BodyPose,
	type Equipment,
	type FigureExercise,
	type LimbPose,
	mirrorLimb,
	type Torso,
} from "../solve";
import { getCos, getEased, getSin, mix, mixVectors } from "./poseHelpers";

/** Lying on the pole: the back on top of it, feet flat, arms on the floor. */
const LYING_PELVIS: Vec3 = [0, 0.262, 0];
const ALONG_BODY = new Vector3(0, 0, 1);

function buildPole(getShift: (k: number) => number = () => 0): Equipment {
	return {
		kind: "pole",
		length: 1.05,
		place: (_, k) => ({ at: [getShift(k), 0.075, -0.36], axis: ALONG_BODY }),
	};
}
const POLE = buildPole();

const LYING_BODY: BodyPose = {
	pelvis: LYING_PELVIS,
	turn: { pitch: -90 },
	head: { pitch: 3 },
};

const BENT_LEG = {
	foot: [0.14, 0.085, 0.46],
	footTurn: { yaw: 4 },
	knee: [0.1, 1, 0.3],
} satisfies Partial<LimbPose>;

/** A leg stretched out on its heel. */
const STRETCHED_LEG = {
	foot: [0.17, 0.068, 0.82],
	footTurn: { pitch: -76, twist: 12 },
	knee: [0.15, 1, 0.3],
} satisfies Partial<LimbPose>;

/** From bent (0) to stretched out (1); the heel slides along the floor. */
function getSlidingLeg(share: number) {
	return {
		foot: mixVectors(BENT_LEG.foot, STRETCHED_LEG.foot, share),
		footTurn: {
			pitch: mix(0, STRETCHED_LEG.footTurn.pitch, getEased(share, 0.2, 1)),
			yaw: mix(BENT_LEG.footTurn.yaw, 0, share),
			twist: mix(0, STRETCHED_LEG.footTurn.twist, share),
		},
		knee: BENT_LEG.knee,
	} satisfies Partial<LimbPose>;
}

/** An arm resting on the floor, from beside the body (0°) to straight out (90°), palm up. */
function getRestingArm(
	torso: Torso,
	angle: number,
	palm: "up" | "down" = "up",
) {
	const { x, z } = torso.shoulder.l;
	const way = palm === "up" ? 1 : -1;
	return {
		hand: [x + 0.51 * getSin(angle), 0.05, z + 0.51 * getCos(angle)],
		elbow: [0.15, -1, 0],
		thumb: [way * getCos(angle), 0, -way * getSin(angle)],
	} satisfies Partial<LimbPose>;
}
const ARM_BESIDE = 24;

const chestStretch: FigureExercise = {
	name: "Stretch Pole Chest Stretch",
	primary: ["chest"],
	secondary: ["front-delts", "biceps"],
	tempo: [2.6, 2.2, 2.4, 0.6],
	moves: ["Slide the arms out", "Slide back"],
	view: { yaw: 44, pitch: 34 },
	poseBody: () => LYING_BODY,
	placeLimbs: (k, torso) => ({
		l: { ...getRestingArm(torso, mix(ARM_BESIDE, 88, k)), ...BENT_LEG },
	}),
	equipment: [POLE],
};

const butterflyStretch: FigureExercise = {
	name: "Stretch Pole Butterfly Stretch",
	primary: ["adductors"],
	secondary: ["glutes"],
	tempo: [2.4, 2.2, 2.4, 0.6],
	moves: ["Let the knees fall out", "Bring them back"],
	view: { yaw: 40, pitch: 34 },
	poseBody: () => LYING_BODY,
	placeLimbs: (k, torso) => ({
		l: {
			...getRestingArm(torso, ARM_BESIDE),
			foot: mixVectors(BENT_LEG.foot, [0.075, 0.07, 0.5], k),
			footTurn: { yaw: 4, roll: -78 * k },
			knee: mixVectors([0.1, 1, 0.3], [1, 0.12, 0.1], k),
		},
	}),
	equipment: [POLE],
};

const diagonalStretch: FigureExercise = {
	name: "Stretch Pole Diagonal Stretch",
	primary: ["abs", "chest"],
	secondary: ["lats", "quads"],
	tempo: [3, 2.2, 3, 0.6],
	moves: ["Leg out, then the other arm", "Arm back, then the leg"],
	view: { yaw: 44, pitch: 36 },
	poseBody: () => LYING_BODY,
	placeLimbs: (k, torso) => ({
		l: {
			...getRestingArm(torso, ARM_BESIDE),
			...getSlidingLeg(getEased(k, 0, 0.6)),
		},
		r: mirrorLimb({
			...getRestingArm(torso, mix(ARM_BESIDE, 88, getEased(k, 0.4, 1))),
			...BENT_LEG,
		}),
	}),
	equipment: [POLE],
};

const floorScrub: FigureExercise = {
	name: "Stretch Pole Floor Scrub",
	primary: ["front-delts", "chest"],
	secondary: ["upper-back", "side-delts"],
	tempo: [1.8, 0, 0, 0],
	cycle: true,
	moves: ["Circle", "Circle"],
	view: { yaw: 44, pitch: 34 },
	poseBody: () => LYING_BODY,
	placeLimbs(k, torso) {
		const arm = getRestingArm(torso, 34, "down");
		const [x, y, z] = arm.hand;
		return {
			l: {
				...arm,
				elbow: [1, -0.8, 0],
				hand: [
					x + 0.055 * getSin(360 * k),
					y,
					z - 0.045 + 0.055 * getCos(360 * k),
				],
				...BENT_LEG,
			},
		};
	},
	equipment: [POLE],
};

const scapulaReach: FigureExercise = {
	name: "Stretch Pole Scapula Reach",
	primary: ["upper-back"],
	secondary: ["chest", "front-delts"],
	tempo: [0.9, 0.3, 0.9, 0.3],
	moves: ["Reach up", "Let the shoulders drop"],
	view: { yaw: 50, pitch: 16 },
	poseBody: () => LYING_BODY,
	placeLimbs(k, torso) {
		const { x, y, z } = torso.shoulder.l;
		const reach = mix(-0.025, 0.06, k);
		return {
			l: {
				hand: [x, y + 0.595 + reach, z],
				elbow: [1, 0, 0.4],
				thumb: [0, 0, -1],
				shoulderReach: reach,
				...BENT_LEG,
			},
		};
	},
	equipment: [POLE],
};

const armFlap: FigureExercise = {
	name: "Stretch Pole Arm Flap",
	primary: ["chest", "front-delts"],
	secondary: ["upper-back", "side-delts"],
	tempo: [1.7, 0.2, 1.7, 0.2],
	moves: ["Slide the arms out", "Slide back"],
	view: { yaw: 44, pitch: 36 },
	poseBody: () => LYING_BODY,
	placeLimbs: (k, torso) => ({
		l: { ...getRestingArm(torso, mix(ARM_BESIDE, 72, k)), ...BENT_LEG },
	}),
	equipment: [POLE],
};

const footWiper: FigureExercise = {
	name: "Stretch Pole Foot Wiper",
	primary: ["glutes"],
	secondary: ["adductors", "quads"],
	tempo: [0.7, 0.05, 0.7, 0.05],
	moves: ["Toes out", "Toes in"],
	view: { yaw: 36, pitch: 32 },
	poseBody: () => LYING_BODY,
	placeLimbs: (k, torso) => ({
		l: {
			...getRestingArm(torso, ARM_BESIDE),
			...STRETCHED_LEG,
			footTurn: { pitch: -76, twist: mix(-18, 48, k) },
			// The whole leg turns with the foot.
			knee: [mix(-0.2, 0.6, k), 1, 0.3],
		},
	}),
	equipment: [POLE],
};

const kneeShake: FigureExercise = {
	name: "Stretch Pole Knee Shake",
	primary: ["quads", "glutes"],
	secondary: ["hamstrings", "adductors"],
	tempo: [0.4, 0.02, 0.4, 0.08],
	moves: ["Lift the knees a little", "Let them sink"],
	view: { yaw: 40, pitch: 22 },
	poseBody: () => LYING_BODY,
	placeLimbs: (k, torso) => ({
		l: {
			...getRestingArm(torso, ARM_BESIDE),
			foot: [0.2, 0.07, mix(0.795, 0.755, k)],
			footTurn: { pitch: -66, twist: 32 },
			knee: [0.6, 1, 0.3],
		},
	}),
	equipment: [POLE],
};

const smallSway: FigureExercise = {
	name: "Stretch Pole Small Sway",
	primary: ["lower-back"],
	secondary: ["abs", "upper-back"],
	tempo: [1.1, 0.05, 1.1, 0.05],
	sway: true,
	moves: ["Sway left", "Sway right"],
	view: { yaw: 16, pitch: 34 },
	// The pole rolls half as far as the body on top of it.
	poseBody: (k) => ({
		...LYING_BODY,
		pelvis: [0.04 * k, LYING_PELVIS[1], 0],
		turn: { pitch: -90, twist: 5 * k },
	}),
	placeLimbs: () => {
		const limb: LimbPose = {
			hand: [0.39, 0.05, -0.01],
			elbow: [0.6, -1, 0],
			thumb: [0.9, 0, -0.4],
			...BENT_LEG,
		};
		return { l: limb };
	},
	equipment: [buildPole((k) => 0.02 * k)],
};

const breathing: FigureExercise = {
	name: "Stretch Pole Breathing",
	primary: ["abs"],
	secondary: ["chest"],
	tempo: [2.4, 0.3, 3, 0.8],
	moves: ["Breathe in", "Breathe out"],
	view: { yaw: 46, pitch: 24 },
	// Only the ribs rise, a little.
	poseBody: (k) => ({
		...LYING_BODY,
		spine: { pitch: -3.5 * k },
		head: { pitch: 3 + 3.5 * k },
	}),
	placeLimbs: () => ({
		l: {
			hand: [0.39, 0.05, -0.01],
			elbow: [0.6, -1, 0],
			thumb: [0.9, 0, -0.4],
			...BENT_LEG,
		},
	}),
	equipment: [POLE],
};

export const POLE_EXERCISES: readonly FigureExercise[] = [
	chestStretch,
	butterflyStretch,
	diagonalStretch,
	floorScrub,
	scapulaReach,
	armFlap,
	footWiper,
	kneeShake,
	smallSway,
	breathing,
];
