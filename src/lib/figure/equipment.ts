/**
 * Equipment built from simple solids. Long items lie along X with their
 * middle, or the grip, at the origin; standing ones have the floor at Y 0.
 */
import {
	BoxGeometry,
	type BufferGeometry,
	CylinderGeometry,
	ExtrudeGeometry,
	Group,
	Mesh,
	MeshStandardMaterial,
	Shape,
	SphereGeometry,
	TorusGeometry,
	Vector3,
} from "three";
import type { FigurePalette } from "./palette";
import type { Vec3 } from "./skeleton";
import type { EquipmentKind, Placement } from "./solve";

const QUARTER_TURN = Math.PI / 2;
/** Turns a cylinder to lie along X. */
const ALONG_X: Vec3 = [0, 0, QUARTER_TURN];
const ORIGIN: Vec3 = [0, 0, 0];
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const ENDS = [-1, 1] as const;

type MaterialName = "steel" | "iron" | "pad" | "foam";

export class EquipmentShop {
	private readonly materials: Record<MaterialName, MeshStandardMaterial> = {
		steel: new MeshStandardMaterial({ roughness: 0.35, metalness: 0.35 }),
		iron: new MeshStandardMaterial({ roughness: 0.7 }),
		pad: new MeshStandardMaterial({ roughness: 0.85 }),
		foam: new MeshStandardMaterial({ roughness: 0.8 }),
	};

	setPalette({ steel, iron, pad, foam }: FigurePalette) {
		this.materials.steel.color.set(steel);
		this.materials.iron.color.set(iron);
		this.materials.pad.color.set(pad);
		this.materials.foam.color.set(foam);
	}

	build(kind: EquipmentKind, length?: number): Group {
		const group = new Group();
		const add = (
			geometry: BufferGeometry,
			material: MaterialName,
			position: Vec3 = ORIGIN,
			rotation: Vec3 = ORIGIN,
		) => {
			const mesh = new Mesh(geometry, this.materials[material]);
			mesh.position.set(...position);
			mesh.rotation.set(...rotation);
			mesh.castShadow = true;
			mesh.receiveShadow = true;
			group.add(mesh);
		};
		BUILDERS[kind](add, length);
		return group;
	}

	dispose() {
		for (const material of Object.values(this.materials)) material.dispose();
	}
}

export function disposeEquipment(group: Group) {
	group.traverse((item) => {
		if (item instanceof Mesh) item.geometry.dispose();
	});
}

/** Moves a piece to where the pose needs it. */
export function placeEquipment(group: Group, placement: Placement) {
	if ("from" in placement) {
		const line = new Vector3(...placement.to).sub(placement.from);
		group.position.copy(placement.from);
		group.scale.y = line.length();
		group.quaternion.setFromUnitVectors(Y_AXIS, line.normalize());
		return;
	}
	const { at, axis } = placement;
	if (at instanceof Vector3) group.position.copy(at);
	else group.position.set(...at);
	if (axis)
		group.quaternion.setFromUnitVectors(X_AXIS, axis.clone().normalize());
}

type AddPart = (
	geometry: BufferGeometry,
	material: MaterialName,
	position?: Vec3,
	rotation?: Vec3,
) => void;

function buildTube(radius: number, length: number): CylinderGeometry {
	return new CylinderGeometry(radius, radius, length, 36);
}

/** One metre long from the origin upwards, to be stretched into place. */
function buildLine(radius: number): BufferGeometry {
	return buildTube(radius, 1).translate(0, 0.5, 0);
}

/** A flat pad with rounded corners and edges, centred on the origin. */
function buildCushion(
	width: number,
	height: number,
	depth: number,
	radius = 0.02,
): BufferGeometry {
	const x = width / 2;
	const y = depth / 2;
	const shape = new Shape()
		.moveTo(radius - x, -y)
		.lineTo(x - radius, -y)
		.quadraticCurveTo(x, -y, x, radius - y)
		.lineTo(x, y - radius)
		.quadraticCurveTo(x, y, x - radius, y)
		.lineTo(radius - x, y)
		.quadraticCurveTo(-x, y, -x, y - radius)
		.lineTo(-x, radius - y)
		.quadraticCurveTo(-x, -y, radius - x, -y);
	const bevel = Math.min(0.014, height / 3);
	return new ExtrudeGeometry(shape, {
		depth: height - 2 * bevel,
		bevelSize: bevel,
		bevelThickness: bevel,
		bevelOffset: -bevel,
		bevelSegments: 4,
		curveSegments: 8,
	})
		.rotateX(QUARTER_TURN)
		.translate(0, height / 2 - bevel, 0);
}

const PLATE_RADIUS = 0.225;
const BENCH_TOP = 0.45;
const SEAT_TOP = 0.5;
const THIGH_PAD_HEIGHT = 0.71;
const POST_HEIGHT = 1.5;
const POST_GAP = 1.16;

const BUILDERS: Record<
	EquipmentKind,
	(add: AddPart, length: number | undefined) => void
> = {
	barbell(add) {
		add(buildTube(0.014, 1.32), "steel", ORIGIN, ALONG_X);
		for (const end of ENDS) {
			add(buildTube(0.025, 0.36), "steel", [end * 0.84, 0, 0], ALONG_X);
			add(buildTube(PLATE_RADIUS, 0.036), "iron", [end * 0.7, 0, 0], ALONG_X);
			add(
				new TorusGeometry(PLATE_RADIUS - 0.012, 0.017, 12, 48),
				"iron",
				[end * 0.72, 0, 0],
				[0, QUARTER_TURN, 0],
			);
			add(
				buildTube(PLATE_RADIUS * 0.34, 0.05),
				"steel",
				[end * 0.705, 0, 0],
				ALONG_X,
			);
			add(
				buildTube(PLATE_RADIUS * 0.72, 0.03),
				"iron",
				[end * 0.75, 0, 0],
				ALONG_X,
			);
		}
	},
	bar(add, length = 1.2) {
		add(buildTube(0.015, length), "steel", ORIGIN, ALONG_X);
	},
	pulldownBar(add) {
		add(buildTube(0.015, 0.9), "steel", ORIGIN, ALONG_X);
		for (const end of ENDS)
			add(
				buildTube(0.016, 0.2),
				"iron",
				[end * 0.535, -0.035, 0],
				[0, 0, QUARTER_TURN - end * 0.4],
			);
		add(buildTube(0.008, 0.07), "steel", [0, 0.035, 0]);
	},
	dumbbell(add) {
		add(buildTube(0.014, 0.16), "steel", ORIGIN, ALONG_X);
		for (const end of ENDS)
			add(
				new CylinderGeometry(0.055, 0.055, 0.085, 6),
				"iron",
				[end * 0.108, 0, 0],
				ALONG_X,
			);
	},
	// Held upside down by the handle, the bell above.
	kettlebell(add) {
		add(new TorusGeometry(0.05, 0.014, 14, 36), "iron", [0, 0.03, 0]);
		add(new SphereGeometry(0.092, 36, 28), "iron", [0, 0.155, 0]);
	},
	roller(add, length = 0.2) {
		add(buildTube(0.07, length), "foam", ORIGIN, ALONG_X);
	},
	bench(add, length = 1.2) {
		add(buildCushion(0.29, 0.075, length), "pad", [0, BENCH_TOP - 0.0375, 0]);
		add(new BoxGeometry(0.06, 0.05, length * 0.86), "iron", [
			0,
			BENCH_TOP - 0.1,
			0,
		]);
		const legHeight = BENCH_TOP - 0.12;
		for (const end of ENDS) {
			const z = end * length * 0.38;
			add(new BoxGeometry(0.05, legHeight, 0.05), "iron", [
				0,
				legHeight / 2,
				z,
			]);
			add(new BoxGeometry(0.42, 0.04, 0.06), "iron", [0, 0.02, z]);
		}
	},
	mat(add, length = 1.9) {
		add(buildCushion(0.72, 0.024, length, 0.03), "pad", [0, 0.012, 0]);
	},
	posts(add) {
		for (const end of ENDS) {
			const x = (end * POST_GAP) / 2;
			add(new BoxGeometry(0.055, POST_HEIGHT, 0.055), "iron", [
				x,
				POST_HEIGHT / 2,
				0,
			]);
			add(new BoxGeometry(0.06, 0.04, 0.6), "iron", [x, 0.02, 0]);
		}
	},
	pulldownSeat(add) {
		const legHeight = SEAT_TOP - 0.07;
		add(buildCushion(0.32, 0.07, 0.36), "pad", [0, SEAT_TOP - 0.035, -0.02]);
		add(new BoxGeometry(0.06, legHeight, 0.06), "iron", [0, legHeight / 2, 0]);
		add(new BoxGeometry(0.06, 0.05, 0.85), "iron", [0, 0.025, 0.3]);
		add(new BoxGeometry(0.06, 2.2, 0.08), "iron", [0, 1.1, 0.72]);
		add(new BoxGeometry(0.05, 0.06, 0.72), "iron", [0, 2.18, 0.4]);
		add(buildTube(0.06, 0.03), "steel", [0, 2.12, 0.1], ALONG_X);
		add(buildTube(0.052, 0.48), "pad", [0, THIGH_PAD_HEIGHT, 0.27], ALONG_X);
		add(new BoxGeometry(0.04, 0.04, 0.45), "iron", [0, THIGH_PAD_HEIGHT, 0.49]);
	},
	cable(add) {
		add(buildLine(0.004), "steel");
	},
	band(add) {
		add(buildLine(0.009), "foam");
	},
	anchor(add) {
		add(new BoxGeometry(0.07, 0.4, 0.07), "iron", [-0.03, 0.2, 0]);
		add(new BoxGeometry(0.22, 0.03, 0.3), "iron", [-0.05, 0.015, 0]);
	},
};
