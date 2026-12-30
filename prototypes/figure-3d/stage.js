// The 3D stage: scene, lights, camera orbit and the rep clock.
import * as THREE from "three";
import { build, materials } from "./equipment.js";
import { Figure, solve } from "./figure.js";

const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
/** Rep progress at time t (seconds): { k, phase } where phase 0 and 1 are the two moves. */
export function repAt(exercise, t) {
	const [a, b, c, d] = exercise.tempo;
	t = ((t % (a + b + c + d)) + a + b + c + d) % (a + b + c + d);
	const k =
		t < a
			? ease(t / a)
			: t < a + b
				? 1
				: t < a + b + c
					? 1 - ease((t - a - b) / c)
					: 0;
	return { k: exercise.sway ? k * 2 - 1 : k, phase: t < a + b ? 0 : 1 };
}
export const repSeconds = (e) => e.tempo.reduce((s, x) => s + x, 0);

export class Stage {
	constructor(canvas) {
		this.canvas = canvas;
		this.renderer = new THREE.WebGLRenderer({
			canvas,
			antialias: true,
			alpha: true,
		});
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		this.scene = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30);
		this.sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.5);
		this.key = new THREE.DirectionalLight(0xffffff, 2.4);
		this.rim = new THREE.DirectionalLight(0xffffff, 1.1);
		this.key.castShadow = true;
		this.key.shadow.mapSize.set(1024, 1024);
		Object.assign(this.key.shadow.camera, {
			left: -1.6,
			right: 1.6,
			top: 1.7,
			bottom: -1.7,
			near: 0.5,
			far: 9,
		});
		this.key.shadow.bias = -0.0006;
		this.key.shadow.normalBias = 0.012;
		this.key.shadow.radius = 5;
		this.floor = new THREE.Mesh(
			new THREE.CircleGeometry(6, 48),
			new THREE.ShadowMaterial({ opacity: 0.22 }),
		);
		this.floor.rotation.x = -Math.PI / 2;
		this.floor.position.y = 0.007;
		this.floor.receiveShadow = true;
		this.scene.add(
			this.sky,
			this.key,
			this.key.target,
			this.rim,
			this.rim.target,
			this.floor,
		);
		this.figure = new Figure();
		this.scene.add(this.figure.mesh);
		this.props = [];
		this.yaw = this.toYaw = 0;
		this.pitch = this.toPitch = 0;
	}

	setColors({
		skin,
		shorts,
		shoe,
		main,
		help,
		steel,
		dark,
		pad,
		foam,
		shadow,
		sky,
		ground,
	}) {
		const u = this.figure.uniforms;
		u.cSkin.value.set(skin);
		u.cShorts.value.set(shorts);
		u.cShoe.value.set(shoe);
		u.cMain.value.set(main);
		u.cHelp.value.set(help);
		materials.steel.color.set(steel);
		materials.dark.color.set(dark);
		materials.pad.color.set(pad);
		materials.foam.color.set(foam);
		this.floor.material.opacity = shadow;
		this.sky.color.set(sky);
		this.sky.groundColor.set(ground);
	}

	setExercise(exercise, jump = false) {
		for (const p of this.props) this.scene.remove(p.group);
		this.exercise = exercise;
		this.props = exercise.props.map(([type, options, follow]) => {
			const group = build[type](options);
			this.scene.add(group);
			return { group, follow };
		});
		this.figure.setMuscles(
			exercise.primary,
			exercise.secondary,
			exercise.armOnly,
		);
		// frame the whole rep, so the camera never has to chase it
		const points = [];
		const corners = (box) => {
			for (let i = 0; i < 8; i++)
				points.push(
					new THREE.Vector3(
						i & 1 ? box.max.x : box.min.x,
						i & 2 ? box.max.y : box.min.y,
						i & 4 ? box.max.z : box.min.z,
					),
				);
		};
		for (const k of exercise.sway ? [-1, 0, 1] : [0, 0.5, 1]) {
			const { J } = solve(exercise, k);
			for (const name of [
				"head",
				"lHand",
				"rHand",
				"lElbow",
				"rElbow",
				"lKnee",
				"rKnee",
				"lBall",
				"rBall",
				"lAnkle",
				"rAnkle",
				"pelvis",
			])
				corners(
					new THREE.Box3().setFromCenterAndSize(
						J[name],
						new THREE.Vector3(0.16, name === "head" ? 0.42 : 0.1, 0.16),
					),
				);
			this.follow(J, k);
			for (const p of this.props)
				corners(new THREE.Box3().setFromObject(p.group));
		}
		this.points = points;
		this.center = new THREE.Box3()
			.setFromPoints(points)
			.getCenter(new THREE.Vector3());
		this.setView(exercise.view[0], exercise.view[1]);
		if (jump) {
			this.yaw = this.toYaw;
			this.pitch = this.toPitch;
		}
	}

	setView(yaw, pitch) {
		// turn the short way round
		this.toYaw = this.yaw + ((((yaw - this.yaw) % 360) + 540) % 360) - 180;
		this.toPitch = pitch;
	}
	orbit(dx, dy) {
		this.yaw = this.toYaw = this.yaw - dx * 0.5;
		this.pitch = this.toPitch = Math.min(
			80,
			Math.max(-4, this.pitch + dy * 0.35),
		);
	}

	follow(J, k) {
		for (const { group, follow } of this.props) {
			const f = follow(J, k);
			if (f.from) {
				const to = new THREE.Vector3(...f.to),
					d = to.clone().sub(f.from);
				group.position.copy(f.from);
				group.scale.y = d.length();
				group.quaternion.setFromUnitVectors(
					new THREE.Vector3(0, 1, 0),
					d.normalize(),
				);
				continue;
			}
			if (f.at.isVector3) group.position.copy(f.at);
			else group.position.set(...f.at);
			if (f.axis)
				group.quaternion.setFromUnitVectors(
					new THREE.Vector3(1, 0, 0),
					f.axis.clone().normalize(),
				);
		}
	}

	draw(t, still = false) {
		const { k, phase } = repAt(this.exercise, t);
		const { bones, J } = solve(this.exercise, k);
		this.figure.pose(bones);
		this.follow(J, k);
		const w = this.canvas.clientWidth,
			h = this.canvas.clientHeight,
			dpr = Math.min(2, devicePixelRatio);
		if (
			this.canvas.width !== Math.round(w * dpr) ||
			this.canvas.height !== Math.round(h * dpr)
		) {
			this.renderer.setPixelRatio(dpr);
			this.renderer.setSize(w, h, false);
			this.camera.aspect = w / h;
		}
		const f = still ? 1 : 0.14;
		this.yaw += (this.toYaw - this.yaw) * f;
		this.pitch += (this.toPitch - this.pitch) * f;
		const y = THREE.MathUtils.degToRad(this.yaw),
			p = THREE.MathUtils.degToRad(this.pitch),
			c = this.center;
		const dir = new THREE.Vector3(
			Math.sin(y) * Math.cos(p),
			Math.sin(p),
			Math.cos(y) * Math.cos(p),
		);
		const side = new THREE.Vector3(Math.cos(y), 0, -Math.sin(y)),
			up = dir.clone().cross(side);
		const tan = Math.tan(THREE.MathUtils.degToRad(13)) * 0.94;
		let dist = 0;
		for (const q of this.points) {
			const d = q.clone().sub(c);
			dist = Math.max(
				dist,
				d.dot(dir) +
					Math.max(
						Math.abs(d.dot(side)) / this.camera.aspect,
						Math.abs(d.dot(up)),
					) /
						tan,
			);
		}
		this.camera.position.copy(c).addScaledVector(dir, dist);
		this.camera.lookAt(c);
		this.camera.updateProjectionMatrix();
		// lights travel with the camera, so the form always reads
		this.key.target.position.copy(c);
		this.rim.target.position.copy(c);
		this.key.position
			.copy(c)
			.addScaledVector(side, -1.7)
			.addScaledVector(new THREE.Vector3(0, 1, 0), 3.4)
			.addScaledVector(dir, 1.9);
		this.rim.position
			.copy(c)
			.addScaledVector(side, 2.4)
			.addScaledVector(new THREE.Vector3(0, 1, 0), 1.4)
			.addScaledVector(dir, -2.2);
		this.renderer.render(this.scene, this.camera);
		return { k, phase, miss: J.miss };
	}
}
