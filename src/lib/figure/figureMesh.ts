/** The figure as a skinned three.js mesh: poses its bones and colours its muscles. */
import {
	Bone,
	BufferAttribute,
	BufferGeometry,
	Color,
	Matrix4,
	MeshStandardMaterial,
	Skeleton,
	SkinnedMesh,
	Vector3,
} from "three";
import type { MuscleGroup } from "../../db/types";
import type { FigureBody } from "./body";
import type { FigurePalette } from "./palette";
import { FIGURE_MUSCLES } from "./skeleton";
import { type BonePose, buildRestBones, type FigureExercise } from "./solve";

const ONE = new Vector3(1, 1, 1);
/** Muscles that work on one side only when one arm does. */
const ARM_SIDE_MUSCLES: ReadonlySet<MuscleGroup> = new Set([
	"chest",
	"lats",
	"front-delts",
	"side-delts",
	"rear-delts",
	"biceps",
	"triceps",
	"forearms",
]);

const LEG_SIDE_MUSCLES: ReadonlySet<MuscleGroup> = new Set([
	"glutes",
	"quads",
	"hamstrings",
	"adductors",
	"calves",
]);

const VERTEX_HEAD = `#include <common>
attribute vec3 rest;
attribute vec2 heat;
varying vec3 vRest;
varying vec2 vHeat;`;
const FRAGMENT_HEAD = `#include <common>
uniform vec3 skin, shorts, shoes, primaryMuscle, secondaryMuscle;
uniform float showMuscles;
varying vec3 vRest;
varying vec2 vHeat;`;
/** Clothes are cut from the rest position, so their edges stay sharp however the body bends. */
const FRAGMENT_COLOR = `float edge = fwidth(vRest.y) + 1e-5;
float inShorts = smoothstep(-edge, edge, vRest.y - 0.70 - 0.12 * max(0.0, abs(vRest.x) - 0.09))
	* smoothstep(-edge, edge, 1.0 - vRest.y) * step(abs(vRest.x), 0.24);
float inShoes = smoothstep(-edge, edge, 0.088 + 0.12 * max(0.0, -vRest.z - 0.01) - vRest.y);
vec3 tint = mix(mix(skin, shorts, inShorts), shoes, inShoes);
tint = mix(tint, secondaryMuscle, showMuscles * 0.9 * smoothstep(0.15, 0.75, vHeat.y));
tint = mix(tint, primaryMuscle, showMuscles * smoothstep(0.15, 0.75, vHeat.x));
diffuseColor.rgb = tint;`;

export class FigureMesh {
	readonly mesh: SkinnedMesh;
	private readonly heat: BufferAttribute;
	private readonly uniforms = {
		skin: { value: new Color() },
		shorts: { value: new Color() },
		shoes: { value: new Color() },
		primaryMuscle: { value: new Color() },
		secondaryMuscle: { value: new Color() },
		showMuscles: { value: 1 },
	};
	private readonly body: FigureBody;
	private readonly material: MeshStandardMaterial;

	constructor(body: FigureBody) {
		this.body = body;
		const geometry = new BufferGeometry();
		const positions = new BufferAttribute(body.positions, 3);
		geometry.setAttribute("position", positions);
		geometry.setAttribute("rest", positions);
		geometry.setAttribute(
			"skinIndex",
			new BufferAttribute(body.boneIndexes, 4),
		);
		geometry.setAttribute(
			"skinWeight",
			new BufferAttribute(body.boneWeights, 4, true),
		);
		this.heat = new BufferAttribute(new Float32Array(positions.count * 2), 2);
		geometry.setAttribute("heat", this.heat);
		geometry.setIndex(new BufferAttribute(body.triangles, 1));
		geometry.computeVertexNormals();

		this.material = new MeshStandardMaterial({ roughness: 0.62 });
		this.material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.uniforms);
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", VERTEX_HEAD)
				.replace(
					"#include <begin_vertex>",
					"#include <begin_vertex>\nvRest = rest;\nvHeat = heat;",
				);
			shader.fragmentShader = shader.fragmentShader
				.replace("#include <common>", FRAGMENT_HEAD)
				.replace("#include <color_fragment>", FRAGMENT_COLOR);
		};

		const restBones = buildRestBones();
		const bones = restBones.map(() => {
			const bone = new Bone();
			// `setPose` writes world matrices itself.
			bone.matrixWorldAutoUpdate = false;
			return bone;
		});
		const inverses = restBones.map(({ position, rotation }) =>
			new Matrix4().compose(position, rotation, ONE).invert(),
		);
		this.mesh = new SkinnedMesh(geometry, this.material);
		this.mesh.bindMode = "detached";
		this.mesh.bind(new Skeleton(bones, inverses), new Matrix4());
		this.mesh.castShadow = true;
		this.mesh.receiveShadow = true;
		// Its bounds are those of the rest pose, so culling would hide it wrongly.
		this.mesh.frustumCulled = false;
	}

	setPose(poses: readonly BonePose[]) {
		poses.forEach(({ position, rotation }, i) => {
			this.mesh.skeleton.bones[i]?.matrixWorld.compose(position, rotation, ONE);
		});
	}

	setPalette(palette: FigurePalette) {
		this.uniforms.skin.value.set(palette.skin);
		this.uniforms.shorts.value.set(palette.shorts);
		this.uniforms.shoes.value.set(palette.shoes);
		this.uniforms.primaryMuscle.value.set(palette.primaryMuscle);
		this.uniforms.secondaryMuscle.value.set(palette.secondaryMuscle);
	}

	setMusclesShown(shown: boolean) {
		this.uniforms.showMuscles.value = shown ? 1 : 0;
	}

	setMuscles({ primary, secondary, workingArm, workingLeg }: FigureExercise) {
		const { muscles, positions } = this.body;
		const getAmount = (vertex: number, wanted: readonly MuscleGroup[]) => {
			const side = (positions[vertex * 3] ?? 0) > 0 ? "l" : "r";
			const isArmResting = workingArm !== undefined && side !== workingArm;
			const isLegResting = workingLeg !== undefined && side !== workingLeg;
			let most = 0;
			for (const slot of [0, 2]) {
				const muscle = FIGURE_MUSCLES[muscles[vertex * 4 + slot] ?? 0];
				if (muscle === undefined || !wanted.includes(muscle)) continue;
				if (isArmResting && ARM_SIDE_MUSCLES.has(muscle)) continue;
				if (isLegResting && LEG_SIDE_MUSCLES.has(muscle)) continue;
				most = Math.max(most, (muscles[vertex * 4 + slot + 1] ?? 0) / 255);
			}
			return most;
		};
		for (let i = 0; i < this.heat.count; i++)
			this.heat.setXY(i, getAmount(i, primary), getAmount(i, secondary));
		this.heat.needsUpdate = true;
	}

	dispose() {
		this.mesh.geometry.dispose();
		this.mesh.skeleton.dispose();
		this.material.dispose();
	}
}
