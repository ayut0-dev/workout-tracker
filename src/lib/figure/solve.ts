/**
 * Turns an exercise at one moment into a rotation and position for every bone.
 * An exercise only says where the hips, hands and feet are; two-bone inverse
 * kinematics finds the elbows and knees, so a planted foot never slides and a
 * hand stays on the bar. Only three's maths is used: no DOM, no WebGL.
 */
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { MuscleGroup } from "../../db/types";
import type { RepTiming } from "./rep";
import {
	CORE_BONES,
	type CoreBone,
	LIMB_LENGTHS,
	REST_ARM_DIRECTION,
	REST_JOINTS,
	SIDE_BONES,
	type Side,
	type SideBone,
	type Vec3,
} from "./skeleton";

const SIDES: readonly Side[] = ["l", "r"];
const ARM = [LIMB_LENGTHS.upperArm, LIMB_LENGTHS.foreArm + LIMB_LENGTHS.hand];
const LEG = [LIMB_LENGTHS.thigh, LIMB_LENGTHS.shin];
/** Shoulder to fist with an almost straight arm. */
export const ARM_REACH =
	(LIMB_LENGTHS.upperArm + LIMB_LENGTHS.foreArm + LIMB_LENGTHS.hand) * 0.995;
/** Past this pitch the foot is off the floor or on its toe tips, so the toes stay in line. */
const MAX_PLANTED_PITCH = 76;
/** How far the shoulder rises, and moves in, as the hand goes overhead. */
const SHOULDER_LIFT = 0.05;
const SHOULDER_TUCK = 0.02;

/** Degrees. Pitch + leans forwards; twist turns about the body's own long axis. */
export interface Turn {
	pitch?: number;
	yaw?: number;
	roll?: number;
	twist?: number;
}

export interface BodyPose {
	pelvis: Vec3;
	turn?: Turn;
	/** Bend of the whole back, shared between lower and upper spine. */
	spine?: Turn;
	/** Bend of neck and head together. */
	head?: Turn;
}

export interface LimbPose {
	/** Middle of the fist. */
	hand: Vec3;
	/** Direction the elbow points. */
	elbow: Vec3;
	/** Direction the thumb end of the grip points. */
	thumb: Vec3;
	/** The ankle. */
	foot: Vec3;
	/** Degrees: pitch + points the toes down, yaw + turns them to the left. */
	footTurn?: Turn;
	/** Instead of footTurn: the foot follows the shin, toes pointed this many degrees. */
	ankleBend?: number;
	/** Metres the shoulder slides forwards out of the chest. */
	shoulderReach?: number;
	/** Direction the knee points. */
	knee: Vec3;
}

/** What `placeLimbs` can build on: the trunk is already posed. */
export interface Torso {
	shoulder: Record<Side, Vector3>;
	hip: Record<Side, Vector3>;
	/** A point given at rest, moved with the chest. */
	getChestPoint: (rest: Vec3) => Vec3;
	getChestDirection: (rest: Vec3) => Vec3;
}

export interface LimbJoints {
	shoulder: Vector3;
	elbow: Vector3;
	wrist: Vector3;
	hand: Vector3;
	thumb: Vector3;
	hip: Vector3;
	knee: Vector3;
	ankle: Vector3;
	ball: Vector3;
}

export interface Joints {
	core: Record<CoreBone, Vector3>;
	l: LimbJoints;
	r: LimbJoints;
}

export type EquipmentKind =
	| "adjustableBench"
	| "anchor"
	| "band"
	| "bar"
	| "barbell"
	| "bench"
	| "bike"
	| "block"
	| "box"
	| "cable"
	| "cableTower"
	| "doorway"
	| "dowel"
	| "dumbbell"
	| "flyMachine"
	| "footPlate"
	| "hangingKettlebell"
	| "kettlebell"
	| "kneePad"
	| "legCurlSeat"
	| "legPressSeat"
	| "lever"
	| "mat"
	| "padRoller"
	| "pedal"
	| "plate"
	| "pole"
	| "posts"
	| "preacherSeat"
	| "pulldownBar"
	| "pulldownSeat"
	| "roller"
	| "rope"
	| "rowSeat"
	| "stripes"
	| "wall";

/** Where a piece of equipment is: at a point, along an axis, or stretched between two points. */
export type Placement =
	| { at: Vector3 | Vec3; axis?: Vector3 }
	| { from: Vector3; to: Vec3 | Vector3 };

export interface Equipment {
	kind: EquipmentKind;
	/** Metres; the height of standing things, the thickness of a knee pad. */
	length?: number;
	/** Degrees the backrest is raised. */
	angle?: number;
	/** `k` is the moment in the rep, for things that move on their own. */
	place: (joints: Joints, k: number) => Placement;
}

export interface FigureExercise extends RepTiming {
	name: string;
	primary: readonly MuscleGroup[];
	secondary: readonly MuscleGroup[];
	/** Set when one arm does the work, so the resting arm is not highlighted. */
	workingArm?: Side;
	/** The same for one leg. */
	workingLeg?: Side;
	/** What the two moves of the rep are called. */
	moves: readonly [string, string];
	/** Best camera angle, degrees. Yaw 0 faces the figure at rest. */
	view: { yaw: number; pitch: number };
	poseBody: (k: number) => BodyPose;
	/** The right side mirrors the left unless given. */
	placeLimbs: (k: number, torso: Torso) => { l: LimbPose; r?: LimbPose };
	equipment: readonly Equipment[];
}

export interface BonePose {
	rotation: Quaternion;
	position: Vector3;
}

export interface SolvedPose {
	/** One pose per bone, in `BONE_ORDER`. */
	bones: BonePose[];
	joints: Joints;
	/** Metres by which the worst hand or foot target was out of reach. */
	reachError: number;
}

/** Bone order of the body file: the trunk, the left side, the right side. */
export const BONE_COUNT = CORE_BONES.length + 2 * SIDE_BONES.length;

function buildVector([x, y, z]: Vec3): Vector3 {
	return new Vector3(x, y, z);
}

function buildTurn(turn: Turn = {}, share = 1): Quaternion {
	const getRadians = (degrees = 0) => MathUtils.degToRad(degrees * share);
	return new Quaternion()
		.setFromEuler(
			new Euler(
				getRadians(turn.pitch),
				getRadians(turn.yaw),
				getRadians(turn.roll),
				"YXZ",
			),
		)
		.multiply(
			new Quaternion().setFromAxisAngle(
				new Vector3(0, 1, 0),
				getRadians(turn.twist),
			),
		);
}

function buildBasis(x: Vector3, y: Vector3, z: Vector3): Quaternion {
	return new Quaternion().setFromRotationMatrix(
		new Matrix4().makeBasis(x, y, z),
	);
}

/** `vector` without its part along `axis`, as a unit vector. */
function flattenAlong(vector: Vector3, axis: Vector3): Vector3 {
	return vector.clone().addScaledVector(axis, -vector.dot(axis)).normalize();
}

/** A limb segment's frame: Y runs back up the limb, X is the hinge. */
function buildSegmentFrame(direction: Vector3, hinge: Vector3): Quaternion {
	const y = direction.clone().negate();
	const x = flattenAlong(hinge, y);
	return buildBasis(x, y, x.clone().cross(y));
}

function getHalfway(a: Quaternion, b: Quaternion): Quaternion {
	return a.clone().slerp(b, 0.5);
}

/** Two-bone reach from `root` towards `target`, bending towards `pole`. */
function solveReach(
	root: Vector3,
	target: Vector3,
	[upperLength = 0, lowerLength = 0]: readonly number[],
	pole: Vector3,
	bend: "elbow" | "knee",
) {
	const line = target.clone().sub(root);
	const wanted = line.length();
	const distance = Math.min(wanted, (upperLength + lowerLength) * 0.9995);
	line.normalize();
	const out = flattenAlong(pole, line);
	const cos =
		(upperLength ** 2 + distance ** 2 - lowerLength ** 2) /
		(2 * upperLength * distance);
	const middle = root
		.clone()
		.addScaledVector(line, upperLength * cos)
		.addScaledVector(out, upperLength * Math.sqrt(Math.max(0, 1 - cos * cos)));
	const end = root.clone().addScaledVector(line, distance);
	return {
		middle,
		end,
		hinge: bend === "elbow" ? line.clone().cross(out) : out.clone().cross(line),
		upper: middle.clone().sub(root).normalize(),
		lower: end.clone().sub(middle).normalize(),
		error: wanted - distance,
	};
}

function buildSidePoint(side: Side, [x, y, z]: Vec3): Vector3 {
	return new Vector3(side === "l" ? x : -x, y, z);
}

const ARM_BONES: ReadonlySet<SideBone> = new Set([
	"upperArm",
	"elbowMid",
	"foreArm",
	"foreTwist",
	"hand",
]);
const BONE_JOINTS: Record<SideBone, Vec3> = {
	shoulderMid: REST_JOINTS.shoulder,
	upperArm: REST_JOINTS.shoulder,
	elbowMid: REST_JOINTS.elbow,
	foreArm: REST_JOINTS.elbow,
	foreTwist: REST_JOINTS.wrist,
	hand: REST_JOINTS.wrist,
	hipMid: REST_JOINTS.hip,
	thigh: REST_JOINTS.hip,
	kneeMid: REST_JOINTS.knee,
	shin: REST_JOINTS.knee,
	foot: REST_JOINTS.ankle,
	toe: REST_JOINTS.ball,
};

function buildRestArm(side: Side): Quaternion {
	return buildSegmentFrame(
		buildSidePoint(side, REST_ARM_DIRECTION),
		new Vector3(1, 0, 0),
	);
}
const REST_ARMS: Record<Side, Quaternion> = {
	l: buildRestArm("l"),
	r: buildRestArm("r"),
};

/** Every bone at rest, in the order of the body file. */
export function buildRestBones(): BonePose[] {
	return [
		...CORE_BONES.map((bone) => ({
			rotation: new Quaternion(),
			position: buildVector(REST_JOINTS[bone]),
		})),
		...SIDES.flatMap((side) =>
			SIDE_BONES.map((bone) => ({
				rotation: ARM_BONES.has(bone)
					? REST_ARMS[side].clone()
					: new Quaternion(),
				position: buildSidePoint(side, BONE_JOINTS[bone]),
			})),
		),
	];
}

function buildTrunk(body: BodyPose): Record<CoreBone, BonePose> {
	const attach = (
		parent: BonePose,
		from: Vec3,
		to: Vec3,
		bend: Quaternion,
	): BonePose => ({
		position: buildVector(to)
			.sub(buildVector(from))
			.applyQuaternion(parent.rotation)
			.add(parent.position),
		rotation: parent.rotation.clone().multiply(bend),
	});
	const { pelvis: p, spine: s, chest: c, neck: n, head: h } = REST_JOINTS;
	const pelvis = {
		position: buildVector(body.pelvis),
		rotation: buildTurn(body.turn),
	};
	const spine = attach(pelvis, p, s, buildTurn(body.spine, 0.5));
	const chest = attach(spine, s, c, buildTurn(body.spine, 0.5));
	const neck = attach(chest, c, n, buildTurn(body.head, 0.5));
	const head = attach(neck, n, h, buildTurn(body.head, 0.5));
	return { pelvis, spine, chest, neck, head };
}

export function mirrorVector([x, y, z]: Vec3): Vec3 {
	return [-x, y, z];
}

function mirrorTurn(turn: Turn = {}): Turn {
	const { pitch = 0, yaw = 0, roll = 0, twist = 0 } = turn;
	return { pitch, yaw: -yaw, roll: -roll, twist: -twist };
}

export function mirrorLimb(limb: LimbPose): LimbPose {
	return {
		...limb,
		hand: mirrorVector(limb.hand),
		elbow: mirrorVector(limb.elbow),
		thumb: mirrorVector(limb.thumb),
		foot: mirrorVector(limb.foot),
		knee: mirrorVector(limb.knee),
		footTurn: mirrorTurn(limb.footTurn),
	};
}

function solveSide(
	side: Side,
	limb: LimbPose,
	trunk: Record<CoreBone, BonePose>,
	torso: Torso,
) {
	// Arm. The shoulder blade lifts as the hand goes overhead.
	const chestUp = buildVector(torso.getChestDirection([0, 1, 0]));
	const inwards = buildVector(
		torso.getChestDirection([side === "l" ? -1 : 1, 0, 0]),
	);
	const hand = buildVector(limb.hand);
	const lift = MathUtils.smoothstep(
		hand.clone().sub(torso.shoulder[side]).normalize().dot(chestUp),
		-0.1,
		1,
	);
	const shoulder = torso.shoulder[side]
		.clone()
		.addScaledVector(chestUp, SHOULDER_LIFT * lift)
		.addScaledVector(inwards, SHOULDER_TUCK * lift)
		.addScaledVector(
			buildVector(torso.getChestDirection([0, 0, 1])),
			limb.shoulderReach ?? 0,
		);
	const arm = solveReach(shoulder, hand, ARM, buildVector(limb.elbow), "elbow");
	const upperArm = buildSegmentFrame(arm.upper, arm.hinge);
	const foreArm = buildSegmentFrame(arm.lower, arm.hinge);
	const handUp = arm.lower.clone().negate();
	const thumb = flattenAlong(buildVector(limb.thumb), handUp);
	const handFrame = buildBasis(handUp.clone().cross(thumb), handUp, thumb);
	const wrist = arm.middle
		.clone()
		.addScaledVector(arm.lower, LIMB_LENGTHS.foreArm);

	const hip = torso.hip[side];
	const leg = solveReach(
		hip,
		buildVector(limb.foot),
		LEG,
		buildVector(limb.knee),
		"knee",
	);
	const thigh = buildSegmentFrame(leg.upper, leg.hinge);
	const shin = buildSegmentFrame(leg.lower, leg.hinge);
	const { pitch = 0, yaw = 0 } = limb.footTurn ?? {};
	const foot =
		limb.ankleBend === undefined
			? buildTurn(limb.footTurn)
			: shin.clone().multiply(buildTurn({ pitch: limb.ankleBend }));
	const ball = buildSidePoint(side, REST_JOINTS.ball)
		.sub(buildSidePoint(side, REST_JOINTS.ankle))
		.applyQuaternion(foot)
		.add(leg.end);
	const isOnToes =
		limb.ankleBend === undefined && pitch > 0 && pitch < MAX_PLANTED_PITCH;

	const bones: Record<SideBone, BonePose> = {
		shoulderMid: {
			position: shoulder,
			// The arm's rest frame is not the chest's, so compare rotations since rest.
			rotation: getHalfway(
				trunk.chest.rotation,
				upperArm.clone().multiply(REST_ARMS[side].clone().invert()),
			),
		},
		upperArm: { position: shoulder, rotation: upperArm },
		elbowMid: {
			position: arm.middle,
			rotation: getHalfway(upperArm, foreArm),
		},
		foreArm: { position: arm.middle, rotation: foreArm },
		foreTwist: { position: wrist, rotation: getHalfway(foreArm, handFrame) },
		hand: { position: wrist, rotation: handFrame },
		hipMid: {
			position: hip,
			rotation: getHalfway(trunk.pelvis.rotation, thigh),
		},
		thigh: { position: hip, rotation: thigh },
		kneeMid: { position: leg.middle, rotation: getHalfway(thigh, shin) },
		shin: { position: leg.middle, rotation: shin },
		foot: { position: leg.end, rotation: foot },
		toe: { position: ball, rotation: isOnToes ? buildTurn({ yaw }) : foot },
	};
	const joints: LimbJoints = {
		shoulder,
		elbow: arm.middle,
		wrist,
		hand: arm.end,
		thumb,
		hip,
		knee: leg.middle,
		ankle: leg.end,
		ball,
	};
	return { bones, joints, error: Math.max(arm.error, leg.error) };
}

export function solvePose(exercise: FigureExercise, k: number): SolvedPose {
	const trunk = buildTrunk(exercise.poseBody(k));
	const { chest, pelvis } = trunk;
	const moveWith = (bone: BonePose, rest: Vec3, point: Vector3) =>
		point
			.sub(buildVector(rest))
			.applyQuaternion(bone.rotation)
			.add(bone.position);
	const getShoulder = (side: Side) =>
		moveWith(
			chest,
			REST_JOINTS.chest,
			buildSidePoint(side, REST_JOINTS.shoulder),
		);
	const getHip = (side: Side) =>
		moveWith(pelvis, REST_JOINTS.pelvis, buildSidePoint(side, REST_JOINTS.hip));
	const torso: Torso = {
		shoulder: { l: getShoulder("l"), r: getShoulder("r") },
		hip: { l: getHip("l"), r: getHip("r") },
		getChestPoint: (rest) =>
			moveWith(chest, REST_JOINTS.chest, buildVector(rest)).toArray(),
		getChestDirection: (rest) =>
			buildVector(rest).applyQuaternion(chest.rotation).toArray(),
	};
	const limbs = exercise.placeLimbs(k, torso);
	const l = solveSide("l", limbs.l, trunk, torso);
	const r = solveSide("r", limbs.r ?? mirrorLimb(limbs.l), trunk, torso);
	return {
		bones: [
			...CORE_BONES.map((bone) => trunk[bone]),
			...SIDE_BONES.map((bone) => l.bones[bone]),
			...SIDE_BONES.map((bone) => r.bones[bone]),
		],
		joints: {
			core: {
				pelvis: pelvis.position,
				spine: trunk.spine.position,
				chest: chest.position,
				neck: trunk.neck.position,
				head: trunk.head.position,
			},
			l: l.joints,
			r: r.joints,
		},
		reachError: Math.max(l.error, r.error),
	};
}
