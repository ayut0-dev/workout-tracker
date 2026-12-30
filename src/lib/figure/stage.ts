/**
 * The 3D stage of one exercise: scene, lights and a camera that orbits. Loaded
 * on demand (it brings three.js), so nothing in the start-up bundle may import
 * it other than by `import()`.
 */
import {
	Box3,
	CircleGeometry,
	DirectionalLight,
	type Group,
	HemisphereLight,
	MathUtils,
	Mesh,
	PCFShadowMap,
	PerspectiveCamera,
	Scene,
	ShadowMaterial,
	Vector3,
	WebGLRenderer,
} from "three";
import bodyUrl from "../../assets/figure-body.bin?url";
import { decodeFigureBody, type FigureBody } from "./body";
import { disposeEquipment, EquipmentShop, placeEquipment } from "./equipment";
import { FIGURE_EXERCISES } from "./exercises";
import { FigureMesh } from "./figureMesh";
import type { FigurePalette } from "./palette";
import { getRepMoment } from "./rep";
import {
	type Equipment,
	type FigureExercise,
	type Joints,
	solvePose,
} from "./solve";

const FIELD_OF_VIEW = 26;
/** Share of the view the figure may fill. */
const FILL = 0.94;
const MAX_PIXEL_RATIO = 2;
const MIN_PITCH = -4;
const MAX_PITCH = 80;
const DEGREES_PER_PIXEL = 0.5;
/** Seconds for a camera turn to cover most of its way. */
const TURN_TIME = 0.12;
/** Moments of the rep looked at to frame it. */
const OUTLINE_STEPS = 12;
/** Just above the soles, so shadows meet the shoes. */
const FLOOR_HEIGHT = 0.007;

let bodyPromise: Promise<FigureBody> | undefined;

/** Downloads the body once; a failed download is tried again next time. */
function loadBody(): Promise<FigureBody> {
	bodyPromise ??= fetch(bodyUrl)
		.then((response) => {
			if (!response.ok) throw new Error(`Figure file: ${response.status}`);
			return response.arrayBuffer();
		})
		.then(decodeFigureBody)
		.catch((error: unknown) => {
			bodyPromise = undefined;
			throw error;
		});
	return bodyPromise;
}

/** Builds the stage for a figure from `FIGURE_NAMES`. Rejects when WebGL or the body file is missing. */
export async function createFigureStage(
	canvas: HTMLCanvasElement,
	figureName: string,
): Promise<FigureStage> {
	const exercise = FIGURE_EXERCISES.find(({ name }) => name === figureName);
	if (exercise === undefined) throw new Error(`No figure for ${figureName}`);
	return new FigureStage(canvas, exercise, await loadBody());
}

export class FigureStage {
	readonly exercise: FigureExercise;
	private readonly renderer: WebGLRenderer;
	private readonly scene = new Scene();
	private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 30);
	private readonly sky = new HemisphereLight(0xffffff, 0xffffff, 1.5);
	private readonly keyLight = new DirectionalLight(0xffffff, 2.4);
	private readonly rimLight = new DirectionalLight(0xffffff, 1.1);
	private readonly floor = new Mesh(
		new CircleGeometry(6, 48),
		new ShadowMaterial(),
	);
	private readonly figure: FigureMesh;
	private readonly shop = new EquipmentShop();
	private readonly equipment: { group: Group; place: Equipment["place"] }[];
	/** Corners of everything the rep touches, for framing it. */
	private readonly outline: Vector3[];
	private readonly center: Vector3;
	private yaw: number;
	private pitch: number;
	private targetYaw: number;
	private targetPitch: number;

	constructor(
		canvas: HTMLCanvasElement,
		exercise: FigureExercise,
		body: FigureBody,
	) {
		this.exercise = exercise;
		this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = PCFShadowMap;

		const { shadow } = this.keyLight;
		this.keyLight.castShadow = true;
		shadow.mapSize.set(1024, 1024);
		Object.assign(shadow.camera, {
			left: -1.6,
			right: 1.6,
			top: 1.7,
			bottom: -1.7,
			near: 0.5,
			far: 9,
		});
		shadow.bias = -0.0006;
		shadow.normalBias = 0.012;
		shadow.radius = 4;
		this.floor.rotation.x = -Math.PI / 2;
		this.floor.position.y = FLOOR_HEIGHT;
		this.floor.receiveShadow = true;

		this.figure = new FigureMesh(body);
		this.figure.setMuscles(exercise);
		this.equipment = exercise.equipment.map((item) => ({
			group: this.shop.build(item),
			place: item.place,
		}));
		this.scene.add(
			this.sky,
			this.keyLight,
			this.keyLight.target,
			this.rimLight,
			this.rimLight.target,
			this.floor,
			this.figure.mesh,
			...this.equipment.map(({ group }) => group),
		);

		this.outline = this.measureOutline();
		this.center = new Box3()
			.setFromPoints(this.outline)
			.getCenter(new Vector3());
		this.yaw = this.targetYaw = exercise.view.yaw;
		this.pitch = this.targetPitch = exercise.view.pitch;
	}

	setPalette(palette: FigurePalette) {
		this.figure.setPalette(palette);
		this.shop.setPalette(palette);
		this.sky.color.set(palette.sky);
		this.sky.groundColor.set(palette.ground);
		this.floor.material.opacity = palette.shadow;
	}

	setMusclesShown(shown: boolean) {
		this.figure.setMusclesShown(shown);
	}

	setSize(width: number, height: number, pixelRatio: number) {
		if (width === 0 || height === 0) return;
		this.renderer.setPixelRatio(Math.min(MAX_PIXEL_RATIO, pixelRatio));
		this.renderer.setSize(width, height, false);
		this.camera.aspect = width / height;
		this.camera.updateProjectionMatrix();
	}

	/** Turns the camera the short way round to an angle in degrees. */
	turnTo({ yaw, pitch }: { yaw: number; pitch: number }) {
		const difference = MathUtils.euclideanModulo(yaw - this.yaw + 180, 360);
		this.targetYaw = this.yaw + difference - 180;
		this.targetPitch = pitch;
	}

	/** Follows a finger or mouse by a number of pixels. */
	drag(dx: number, dy: number) {
		this.yaw = this.targetYaw = this.yaw - dx * DEGREES_PER_PIXEL;
		this.pitch = this.targetPitch = MathUtils.clamp(
			this.pitch + dy * DEGREES_PER_PIXEL,
			MIN_PITCH,
			MAX_PITCH,
		);
	}

	/**
	 * Draws the rep at `seconds`. `deltaSeconds` moves the camera on; Infinity
	 * jumps to where it was heading. Returns whether the camera still turns.
	 */
	draw(seconds: number, deltaSeconds: number): boolean {
		const { k } = getRepMoment(this.exercise, seconds);
		const { bones, joints } = solvePose(this.exercise, k);
		this.figure.setPose(bones);
		this.placeAll(joints, k);
		const isTurning = this.moveCamera(deltaSeconds);
		this.renderer.render(this.scene, this.camera);
		return isTurning;
	}

	dispose() {
		for (const { group } of this.equipment) disposeEquipment(group);
		this.shop.dispose();
		this.figure.dispose();
		this.floor.geometry.dispose();
		this.floor.material.dispose();
		this.keyLight.dispose();
		this.renderer.dispose();
		// Phones allow only a few WebGL contexts at once, so give this one back now.
		this.renderer.forceContextLoss();
	}

	private placeAll(joints: Joints, k: number) {
		for (const { group, place } of this.equipment)
			placeEquipment(group, place(joints, k));
	}

	private measureOutline(): Vector3[] {
		const points: Vector3[] = [];
		const addCorners = ({ min, max }: Box3) => {
			for (const x of [min.x, max.x])
				for (const y of [min.y, max.y])
					for (const z of [min.z, max.z]) points.push(new Vector3(x, y, z));
		};
		const limb = new Vector3(0.16, 0.1, 0.16);
		const head = new Vector3(0.16, 0.42, 0.16);
		const start = this.exercise.sway ? -1 : 0;
		for (let step = 0; step <= OUTLINE_STEPS; step++) {
			const k = start + ((1 - start) * step) / OUTLINE_STEPS;
			const { joints } = solvePose(this.exercise, k);
			addCorners(new Box3().setFromCenterAndSize(joints.core.head, head));
			for (const { hand, elbow, hip, knee, ankle, ball } of [
				joints.l,
				joints.r,
			])
				for (const joint of [hand, elbow, hip, knee, ankle, ball])
					addCorners(new Box3().setFromCenterAndSize(joint, limb));
			this.placeAll(joints, k);
			for (const { group } of this.equipment)
				addCorners(new Box3().setFromObject(group));
		}
		return points;
	}

	private moveCamera(deltaSeconds: number): boolean {
		const share = 1 - Math.exp(-deltaSeconds / TURN_TIME);
		this.yaw += (this.targetYaw - this.yaw) * share;
		this.pitch += (this.targetPitch - this.pitch) * share;
		const yaw = MathUtils.degToRad(this.yaw);
		const pitch = MathUtils.degToRad(this.pitch);
		const towards = new Vector3(
			Math.sin(yaw) * Math.cos(pitch),
			Math.sin(pitch),
			Math.cos(yaw) * Math.cos(pitch),
		);
		const side = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
		const up = towards.clone().cross(side);

		// Far enough back for the whole rep to fit at this angle.
		const slope = Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) * FILL;
		let distance = 0;
		for (const point of this.outline) {
			const offset = point.clone().sub(this.center);
			const spread = Math.max(
				Math.abs(offset.dot(side)) / this.camera.aspect,
				Math.abs(offset.dot(up)),
			);
			distance = Math.max(distance, offset.dot(towards) + spread / slope);
		}
		this.camera.position.copy(this.center).addScaledVector(towards, distance);
		this.camera.lookAt(this.center);

		// The lights travel with the camera, so the body reads from every side.
		this.keyLight.target.position.copy(this.center);
		this.keyLight.position
			.copy(this.center)
			.addScaledVector(side, -1.7)
			.addScaledVector(towards, 1.9);
		this.keyLight.position.y += 3.4;
		this.rimLight.target.position.copy(this.center);
		this.rimLight.position
			.copy(this.center)
			.addScaledVector(side, 2.4)
			.addScaledVector(towards, -2.2);
		this.rimLight.position.y += 1.4;
		return (
			Math.abs(this.targetYaw - this.yaw) +
				Math.abs(this.targetPitch - this.pitch) >
			0.05
		);
	}
}
