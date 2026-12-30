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
	PlaneGeometry,
	Shape,
	SphereGeometry,
	TorusGeometry,
	Vector3,
} from "three";
import type { FigurePalette } from "./palette";
import type { Vec3 } from "./skeleton";
import type { Equipment, EquipmentKind, Placement } from "./solve";

const QUARTER_TURN = Math.PI / 2;
/** Turns a cylinder to lie along X. */
const ALONG_X: Vec3 = [0, 0, QUARTER_TURN];
const ORIGIN: Vec3 = [0, 0, 0];
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const ENDS = [-1, 1] as const;

type MaterialName = "steel" | "iron" | "pad" | "foam" | "wall";

export class EquipmentShop {
	private readonly materials: Record<MaterialName, MeshStandardMaterial> = {
		steel: new MeshStandardMaterial({ roughness: 0.35, metalness: 0.35 }),
		iron: new MeshStandardMaterial({ roughness: 0.7 }),
		pad: new MeshStandardMaterial({ roughness: 0.85 }),
		foam: new MeshStandardMaterial({ roughness: 0.8 }),
		wall: new MeshStandardMaterial({ roughness: 0.95 }),
	};

	setPalette({ steel, iron, pad, foam, wall }: FigurePalette) {
		this.materials.steel.color.set(steel);
		this.materials.iron.color.set(iron);
		this.materials.pad.color.set(pad);
		this.materials.foam.color.set(foam);
		this.materials.wall.color.set(wall);
	}

	build({ kind, length, angle }: Equipment): Group {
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
			// A wall is hidden from behind, so its shadow would come from nowhere.
			mesh.castShadow = material !== "wall";
			mesh.receiveShadow = true;
			group.add(mesh);
		};
		BUILDERS[kind](add, length, angle);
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
		const line = (
			placement.to instanceof Vector3
				? placement.to.clone()
				: new Vector3(...placement.to)
		).sub(placement.from);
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
const POST_GAP = 1.16;

/** A padded seat on a post, shared by the machines. */
function addSeat(add: AddPart, top = SEAT_TOP, z = -0.02) {
	const legHeight = top - 0.07;
	add(buildCushion(0.34, 0.07, 0.4), "pad", [0, top - 0.035, z]);
	add(new BoxGeometry(0.06, legHeight, 0.06), "iron", [0, legHeight / 2, z]);
}

const BUILDERS: Record<
	EquipmentKind,
	(add: AddPart, length: number | undefined, angle: number | undefined) => void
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
	// The seat is flat; the backrest rises from its rear edge.
	adjustableBench(add, _length, angle = 30) {
		const tilt = (angle * Math.PI) / 180;
		const along = 0.42;
		const back = buildCushion(0.29, 0.07, 0.82)
			.translate(0, -0.035, -along)
			.rotateX(tilt)
			.translate(0, BENCH_TOP + 0.015, -0.07 - 0.05 * Math.sin(tilt));
		add(back, "pad");
		add(buildCushion(0.3, 0.07, 0.4), "pad", [0, BENCH_TOP - 0.035, 0.08]);
		const legHeight = BENCH_TOP - 0.07;
		add(new BoxGeometry(0.06, legHeight, 0.06), "iron", [0, legHeight / 2, 0]);
		add(new BoxGeometry(0.06, 0.05, 1), "iron", [0, 0.06, -0.25]);
		for (const z of [0.22, -0.74])
			add(new BoxGeometry(0.44, 0.04, 0.06), "iron", [0, 0.02, z]);
		// The strut from the frame up to the middle of the backrest.
		const top = {
			y: BENCH_TOP - 0.06 + along * Math.sin(tilt),
			z: -0.07 - along * Math.cos(tilt) - 0.05 * Math.sin(tilt),
		};
		const foot = { y: 0.06, z: -0.62 };
		const rise = top.y - foot.y;
		const run = top.z - foot.z;
		add(
			new BoxGeometry(0.045, Math.hypot(rise, run), 0.045),
			"iron",
			[0, (top.y + foot.y) / 2, (top.z + foot.z) / 2],
			[Math.atan2(run, rise), 0, 0],
		);
	},
	kneePad(add, thickness = 0.08) {
		add(buildCushion(0.42, thickness, 0.34, 0.04), "pad", [
			0,
			thickness / 2,
			0,
		]);
	},
	hangingKettlebell(add) {
		add(new TorusGeometry(0.05, 0.014, 14, 36), "iron", [0, -0.03, 0]);
		add(new SphereGeometry(0.092, 36, 28), "iron", [0, -0.155, 0]);
	},
	plate(add) {
		add(buildTube(0.19, 0.035), "iron", ORIGIN, ALONG_X);
		add(new TorusGeometry(0.178, 0.02, 12, 48), "iron", ORIGIN, [
			0,
			QUARTER_TURN,
			0,
		]);
		add(buildTube(0.05, 0.042), "steel", ORIGIN, ALONG_X);
	},
	block(add) {
		add(buildCushion(0.11, 0.2, 0.14, 0.015), "foam");
	},
	dowel(add, length = 1.2) {
		add(buildTube(0.013, length), "foam", ORIGIN, ALONG_X);
	},
	// The long foam roller to lie on.
	pole(add, length = 1) {
		add(buildTube(0.075, length), "foam", ORIGIN, ALONG_X);
	},
	// The rope end of a cable, between the hands.
	rope(add, length = 0.3) {
		add(buildTube(0.013, length), "iron", ORIGIN, ALONG_X);
		for (const end of ENDS)
			add(new SphereGeometry(0.026, 20, 14), "iron", [
				(end * length) / 2,
				0,
				0,
			]);
	},
	lever(add) {
		add(buildLine(0.018), "iron");
	},
	padRoller(add, length = 0.36) {
		add(buildTube(0.05, length), "pad", ORIGIN, ALONG_X);
	},
	// Seen from its front only, so it never hides the figure. Faces Z; `angle` turns it.
	wall(add, length = 1.5, angle = 0) {
		add(new PlaneGeometry(length, 1.9).translate(0, 0.95, 0), "wall", ORIGIN, [
			0,
			(angle * Math.PI) / 180,
			0,
		]);
	},
	doorway(add) {
		for (const end of ENDS)
			add(new BoxGeometry(0.1, 2.1, 0.12), "wall", [end * 0.5, 1.05, 0]);
		add(new BoxGeometry(1.1, 0.1, 0.12), "wall", [0, 2.15, 0]);
	},
	box(add, height = 0.3) {
		add(new BoxGeometry(0.6, height, 0.45), "pad", [0, height / 2, 0]);
	},
	// The pulley is above the origin; the tower stands behind it, on +Z.
	cableTower(add, height = 2.1) {
		add(new BoxGeometry(0.3, 2.25, 0.1), "iron", [0, 1.125, 0.16]);
		add(new BoxGeometry(0.5, 0.04, 0.5), "iron", [0, 0.02, 0.16]);
		add(buildTube(0.05, 0.03), "steel", [0, height, 0.05], ALONG_X);
		add(new BoxGeometry(0.05, 0.09, 0.09), "steel", [0, height, 0.1]);
	},
	// Marks on the ground that pass by while walking.
	stripes(add) {
		for (const step of [-1, 0, 1])
			add(new BoxGeometry(0.7, 0.008, 0.05), "pad", [0, 0.004, step * 0.45]);
	},
	pedal(add) {
		add(new BoxGeometry(0.1, 0.022, 0.1), "iron");
	},
	bike(add) {
		add(buildCushion(0.2, 0.07, 0.27, 0.06), "pad", [0, 0.875, -0.22]);
		add(
			new BoxGeometry(0.05, 0.6, 0.05),
			"steel",
			[0, 0.58, -0.17],
			[-0.12, 0, 0],
		);
		add(new BoxGeometry(0.06, 0.07, 0.86), "iron", [0, 0.33, 0.2]);
		add(new BoxGeometry(0.06, 0.8, 0.06), "iron", [0, 0.68, 0.5], [-0.1, 0, 0]);
		add(buildTube(0.23, 0.03), "iron", [0, 0.33, 0.62], ALONG_X);
		add(
			new TorusGeometry(0.22, 0.022, 12, 48),
			"steel",
			[0, 0.33, 0.62],
			[0, QUARTER_TURN, 0],
		);
		add(buildTube(0.014, 0.44), "steel", [0, 1.09, 0.46], ALONG_X);
		for (const end of ENDS)
			add(
				buildTube(0.016, 0.2),
				"iron",
				[end * 0.2, 1.1, 0.55],
				[QUARTER_TURN, 0, 0],
			);
		for (const z of [-0.35, 0.78]) {
			add(new BoxGeometry(0.5, 0.04, 0.07), "iron", [0, 0.02, z]);
			add(new BoxGeometry(0.05, 0.32, 0.05), "iron", [0, 0.17, z * 0.85]);
		}
	},
	rowSeat(add) {
		addSeat(add);
		add(
			buildCushion(0.24, 0.07, 0.34),
			"pad",
			[0, 1.02, 0.2],
			[QUARTER_TURN, 0, 0],
		);
		add(new BoxGeometry(0.05, 0.05, 0.5), "iron", [0, 1.0, 0.48]);
		add(new BoxGeometry(0.07, 1.95, 0.07), "iron", [0, 0.975, 0.74]);
		add(new BoxGeometry(0.8, 0.06, 0.07), "iron", [0, 1.92, 0.74]);
		add(new BoxGeometry(0.06, 0.05, 0.95), "iron", [0, 0.025, 0.35]);
		add(new BoxGeometry(0.6, 0.04, 0.07), "iron", [0, 0.02, 0.8]);
	},
	flyMachine(add) {
		addSeat(add);
		add(
			buildCushion(0.24, 0.07, 0.42),
			"pad",
			[0, 1.0, 0.2],
			[QUARTER_TURN, 0, 0],
		);
		add(new BoxGeometry(0.05, 0.05, 0.3), "iron", [0, 1.0, 0.38]);
		add(new BoxGeometry(0.1, 1.95, 0.1), "iron", [0, 0.975, 0.56]);
		add(new BoxGeometry(0.08, 0.06, 0.6), "iron", [0, 1.92, 0.28]);
		add(new BoxGeometry(0.5, 0.06, 0.08), "iron", [0, 1.92, 0]);
		add(new BoxGeometry(0.06, 0.05, 0.75), "iron", [0, 0.025, 0.25]);
		add(new BoxGeometry(0.6, 0.04, 0.07), "iron", [0, 0.02, 0.6]);
	},
	preacherSeat(add) {
		addSeat(add);
		add(buildCushion(0.56, 0.06, 0.32), "pad", [0, 0.84, 0.235], [0.82, 0, 0]);
		add(new BoxGeometry(0.07, 0.8, 0.07), "iron", [0, 0.4, 0.28]);
		add(new BoxGeometry(0.06, 0.05, 0.75), "iron", [0, 0.025, 0.2]);
		add(new BoxGeometry(0.5, 0.04, 0.07), "iron", [0, 0.02, 0.5]);
	},
	legCurlSeat(add) {
		addSeat(add, 0.55, 0.1);
		add(
			buildCushion(0.34, 0.07, 0.62),
			"pad",
			[0, 0.86, -0.28],
			[QUARTER_TURN - 0.22, 0, 0],
		);
		add(new BoxGeometry(0.06, 0.05, 0.9), "iron", [0, 0.025, 0.1]);
		add(new BoxGeometry(0.5, 0.04, 0.07), "iron", [0, 0.02, -0.33]);
		add(new BoxGeometry(0.06, 0.75, 0.05), "iron", [0, 0.42, -0.36]);
		for (const end of ENDS) {
			add(new BoxGeometry(0.04, 0.62, 0.06), "iron", [end * 0.26, 0.31, 0.32]);
			add(
				buildTube(0.014, 0.12),
				"steel",
				[end * 0.24, 0.62, 0.1],
				[QUARTER_TURN, 0, 0],
			);
		}
	},
	legPressSeat(add) {
		add(buildCushion(0.38, 0.08, 0.36), "pad", [0, 0.4, 0]);
		add(
			buildCushion(0.38, 0.08, 0.72),
			"pad",
			[0, 0.68, -0.4],
			[QUARTER_TURN - 0.6, 0, 0],
		);
		add(new BoxGeometry(0.08, 0.36, 0.3), "iron", [0, 0.18, 0]);
		add(new BoxGeometry(0.06, 0.5, 0.06), "iron", [0, 0.26, -0.42]);
		add(new BoxGeometry(0.1, 0.06, 1.75), "iron", [0, 0.03, 0.35]);
		for (const z of [-0.45, 1.2])
			add(new BoxGeometry(0.6, 0.04, 0.07), "iron", [0, 0.02, z]);
		for (const end of ENDS)
			add(
				buildTube(0.015, 0.14),
				"steel",
				[end * 0.27, 0.46, 0.06],
				[QUARTER_TURN, 0, 0],
			);
	},
	// Slides along the rail of the leg press; the soles rest on its -Z face.
	footPlate(add) {
		add(new BoxGeometry(0.56, 0.44, 0.04), "iron", [0, 0, 0.02]);
		add(new BoxGeometry(0.08, 0.5, 0.06), "steel", [0, -0.32, 0.07]);
	},
	mat(add, length = 1.9) {
		add(buildCushion(0.72, 0.024, length, 0.03), "pad", [0, 0.012, 0]);
	},
	posts(add, height = 1.5) {
		for (const end of ENDS) {
			const x = (end * POST_GAP) / 2;
			add(new BoxGeometry(0.055, height, 0.055), "iron", [x, height / 2, 0]);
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
