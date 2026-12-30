/** Squats, hinges and lunges. How poses are written: see index.ts. */
import { Vector3 } from "three";
import type { FigureExercise, LimbPose } from "../solve";
import {
	BARBELL,
	GOBLET_DUMBBELL,
	getCos,
	getEased,
	getGobletArm,
	getGripCenter,
	getSin,
	getStraightArmHeight,
	LEFT_DUMBBELL,
	mix,
	NEUTRAL,
	OVERHAND,
	RIGHT_DUMBBELL,
} from "./poseHelpers";

/** Lies along Z what is built along X. */
const ACROSS = new Vector3(0, 0, 1);

/** The plates rest on the floor at the start. */
function getDeadliftBarHeight(k: number): number {
	return mix(0.232, 0.808, k);
}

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
	equipment: [BARBELL],
};

const deadlift: FigureExercise = {
	name: "Deadlift (Barbell)",
	primary: ["glutes", "hamstrings", "lower-back"],
	secondary: ["quads", "upper-back", "forearms"],
	tempo: [1.3, 0.35, 1.5, 0.5],
	moves: ["Push the floor away", "Lower"],
	view: { yaw: 62, pitch: 6 },
	poseBody(k) {
		// The knees open first; the back only rises once the bar has passed them.
		const lean = mix(60, 0, getEased(k, 0.2, 1));
		const shoulder = {
			y: getDeadliftBarHeight(k) + 0.591,
			z: mix(0.1, -0.015, getEased(k, 0.3, 1)),
		};
		return {
			pelvis: [
				0,
				shoulder.y - 0.47 * getCos(lean),
				shoulder.z - 0.47 * getSin(lean),
			],
			turn: { pitch: lean },
			head: { pitch: -0.35 * lean },
		};
	},
	placeLimbs: (k) => ({
		l: {
			hand: [0.23, getDeadliftBarHeight(k), mix(0.085, 0.115, k)],
			elbow: [0.6, 0, -1],
			thumb: OVERHAND,
			foot: [0.1, 0.085, 0],
			footTurn: { yaw: 8 },
			knee: [0.25, 0, 1],
		},
	}),
	equipment: [BARBELL],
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
	equipment: [BARBELL],
};

const bulgarianSplitSquat: FigureExercise = {
	name: "Bulgarian Split Squat",
	primary: ["quads", "glutes"],
	secondary: ["hamstrings", "adductors", "calves"],
	workingLeg: "l",
	tempo: [1.5, 0.25, 1.1, 0.45],
	moves: ["Lower", "Push up"],
	view: { yaw: 68, pitch: 8 },
	poseBody(k) {
		const lean = mix(5, 17, k);
		return {
			pelvis: [0, mix(0.89, 0.57, k), mix(0.04, -0.04, k)],
			turn: { pitch: lean },
			head: { pitch: -0.6 * lean },
		};
	},
	placeLimbs(_, torso) {
		const { x, y, z } = torso.shoulder.l;
		const handHeight = getStraightArmHeight(
			{ x, y, z },
			0.25,
			z + 0.02,
			"down",
		);
		const arm = {
			hand: [0.25, handHeight, z + 0.02],
			elbow: [0.2, 0, -1],
			thumb: NEUTRAL,
		} satisfies Partial<LimbPose>;
		return {
			l: {
				...arm,
				foot: [0.09, 0.085, 0.27],
				knee: [0.12, 0, 1],
			},
			r: {
				...arm,
				hand: [-0.25, handHeight, z + 0.02],
				elbow: [-0.2, 0, -1],
				// Laces down on the bench.
				foot: [-0.1, 0.51, -0.63],
				footTurn: { pitch: 160 },
				knee: [0, -1, 0.5],
			},
		};
	},
	equipment: [
		LEFT_DUMBBELL,
		RIGHT_DUMBBELL,
		{
			kind: "bench",
			length: 0.95,
			// Turned to lie across, behind the lifter.
			place: () => ({ at: [0, 0, -0.72], axis: ACROSS }),
		},
	],
};

const gobletSquatHold: FigureExercise = {
	name: "Goblet Squat Hold",
	primary: ["quads", "glutes"],
	secondary: ["adductors", "abs"],
	tempo: [1.6, 2.6, 1.2, 0.7],
	moves: ["Sit down and hold", "Stand"],
	view: { yaw: 40, pitch: 8 },
	poseBody(k) {
		const lean = mix(2, 19, k);
		return {
			pelvis: [0, mix(0.93, 0.38, k), mix(0, -0.17, k)],
			turn: { pitch: lean },
			head: { pitch: -0.6 * lean },
		};
	},
	placeLimbs: (k, torso) => ({
		l: {
			...getGobletArm(torso),
			foot: [0.19, 0.085, 0],
			footTurn: { yaw: 22 },
			knee: [mix(0.4, 0.75, k), 0, 1],
		},
	}),
	equipment: [GOBLET_DUMBBELL],
};

const plateRaiseSquatHold: FigureExercise = {
	name: "Plate Raise Squat Hold",
	primary: ["front-delts", "quads", "glutes"],
	secondary: [
		"side-delts",
		"upper-back",
		"triceps",
		"abs",
		"calves",
		"adductors",
	],
	tempo: [1.8, 0.5, 1.9, 0.5],
	moves: ["Raise the plate", "Lower slowly"],
	view: { yaw: 58, pitch: 8 },
	poseBody: (k) => ({
		pelvis: [0, 0.37, mix(-0.17, -0.15, k)],
		turn: { pitch: mix(20, 14, k) },
		head: { pitch: -8 },
	}),
	placeLimbs(k, torso) {
		const { y, z } = torso.shoulder.l;
		const angle = mix(-4, 86, k);
		return {
			l: {
				hand: [0.19, y + 0.565 * getSin(angle), z + 0.565 * getCos(angle)],
				elbow: [1, -0.4 * getCos(angle), 0.4 * getSin(angle)],
				thumb: [0, getCos(angle), -getSin(angle)],
				foot: [0.19, 0.085, 0],
				footTurn: { yaw: 22 },
				knee: [0.75, 0, 1],
			},
		};
	},
	equipment: [
		{
			kind: "plate",
			// Its face points along the arms.
			place(joints) {
				const at = getGripCenter(joints);
				const shoulders = joints.l.shoulder
					.clone()
					.add(joints.r.shoulder)
					.multiplyScalar(0.5);
				return { at, axis: at.clone().sub(shoulders) };
			},
		},
	],
};

const singleLegGluteBridge: FigureExercise = {
	name: "Single Leg Glute Bridge",
	primary: ["glutes"],
	secondary: ["hamstrings", "abs"],
	workingLeg: "r",
	tempo: [1.1, 0.5, 1.5, 0.4],
	moves: ["Lift the hips", "Lower slowly"],
	view: { yaw: -62, pitch: 14 },
	// The body turns about the shoulders, which stay on the floor.
	poseBody(k) {
		const angle = mix(0, 27, k);
		return {
			pelvis: [0, 0.14 + 0.47 * getSin(angle), -0.47 + 0.47 * getCos(angle)],
			turn: { pitch: -90 - angle },
			head: { pitch: 3 + angle },
		};
	},
	placeLimbs(k, torso) {
		const { x, y, z } = torso.hip.l;
		const rise = mix(38, 27, k);
		return {
			l: {
				hand: [0.32, 0.07, -0.02],
				elbow: [0.6, 0.3, 0],
				thumb: [-1, 0, 0],
				foot: [x, y + 0.82 * getSin(rise), z + 0.82 * getCos(rise)],
				ankleBend: 8,
				knee: [0, 1, 0],
			},
			r: {
				hand: [-0.32, 0.07, -0.02],
				elbow: [-0.6, 0.3, 0],
				thumb: [1, 0, 0],
				foot: [-0.1, 0.085, 0.4],
				knee: [0, 1, 0.3],
			},
		};
	},
	equipment: [{ kind: "mat", place: () => ({ at: [0, 0, -0.1] }) }],
};

export const LOWER_EXERCISES: readonly FigureExercise[] = [
	squat,
	deadlift,
	romanianDeadlift,
	bulgarianSplitSquat,
	gobletSquatHold,
	plateRaiseSquatHold,
	singleLegGluteBridge,
];
