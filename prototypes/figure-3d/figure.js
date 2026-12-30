// The posable figure: loads the sculpted body and turns a pose into bone matrices.
import * as THREE from "three";
import body from "./body.js";
import { ARM_DIR, BONES, LENGTHS, MUSCLES, REST } from "./skeleton.js";

const V3 = THREE.Vector3;
const v = (a) => new V3(...a);
const rad = THREE.MathUtils.degToRad;
const ARM = [LENGTHS.upperArm, LENGTHS.foreArm + LENGTHS.hand];
const LEG = [LENGTHS.thigh, LENGTHS.shin];
export const ARM_REACH = (ARM[0] + ARM[1]) * 0.995;

/** Rotation from [pitch, yaw, roll, twist] in degrees: pitch + leans forwards; twist turns about the body's own long axis. */
const turn = ([p = 0, y = 0, r = 0, t = 0] = []) =>
	new THREE.Quaternion()
		.setFromEuler(new THREE.Euler(rad(p), rad(y), rad(r), "YXZ"))
		.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), rad(t)));

/** Limb frame: Y runs back up the limb, X is the hinge. */
const frame = (dir, hinge) => {
	const y = dir.clone().negate();
	const x = hinge.clone().addScaledVector(y, -hinge.dot(y)).normalize();
	return new THREE.Quaternion().setFromRotationMatrix(
		new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)),
	);
};
const half = (a, b) => a.clone().slerp(b, 0.5);

/** Two-bone reach. `pole` is where the knee or elbow points. */
function reach(root, target, [a, b], pole, bendsBack) {
	const line = target.clone().sub(root);
	const want = line.length();
	const d = Math.min(want, (a + b) * 0.9995);
	line.normalize();
	const out = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
	const cos = (a * a + d * d - b * b) / (2 * a * d);
	const mid = root
		.clone()
		.addScaledVector(line, a * cos)
		.addScaledVector(out, a * Math.sqrt(Math.max(0, 1 - cos * cos)));
	const end = root.clone().addScaledVector(line, d);
	const hinge = bendsBack ? line.clone().cross(out) : out.clone().cross(line);
	return {
		mid,
		end,
		hinge,
		miss: want - d,
		upper: mid.clone().sub(root).normalize(),
		lower: end.clone().sub(mid).normalize(),
	};
}

const restSide = (s) => {
	const m = (p) => new V3(p[0] * s, p[1], p[2]);
	const arm = frame(m(ARM_DIR), new V3(1, 0, 0));
	const none = new THREE.Quaternion();
	return {
		shoulder: m(REST.shoulder),
		hip: m(REST.hip),
		ankle: m(REST.ankle),
		ball: m(REST.ball),
		at: {
			shoulderMid: m(REST.shoulder),
			upperArm: m(REST.shoulder),
			elbowMid: m(REST.elbow),
			foreArm: m(REST.elbow),
			foreTwist: m(REST.wrist),
			hand: m(REST.wrist),
			hipMid: m(REST.hip),
			thigh: m(REST.hip),
			kneeMid: m(REST.knee),
			shin: m(REST.knee),
			foot: m(REST.ankle),
			toe: m(REST.ball),
		},
		rot: (b) =>
			/upperArm|foreArm|foreTwist|hand|elbowMid/.test(b) ? arm : none,
	};
};
const SIDES = { l: restSide(1), r: restSide(-1) };
const CORE = Object.fromEntries(
	["pelvis", "spine", "chest", "neck", "head"].map((b) => [b, v(REST[b])]),
);

/**
 * Solves one moment of an exercise.
 * `exercise.body(k)`  -> { pelvis: [x,y,z], turn, spine, head }   (rotations in degrees)
 * `exercise.limbs(k, J)` -> { l: { hand, elbow, thumb, foot: [x,y,z,pitch,yaw], knee }, r: ... }; r mirrors l when absent.
 * Returns every bone's rotation and position plus the named joints.
 */
export function solve(exercise, k) {
	const b = exercise.body(k);
	const bones = {},
		J = {};
	const set = (name, q, p) => {
		bones[name] = { q, p };
	};
	const qp = turn(b.turn),
		sp = b.spine ?? [0, 0, 0],
		hd = b.head ?? [0, 0, 0];
	const part = (a, f) => turn(a.map((x) => x * f));
	let p = v(b.pelvis),
		q = qp;
	set("pelvis", q, p);
	J.pelvis = p;
	for (const [name, prev, add] of [
		["spine", "pelvis", part(sp, 0.5)],
		["chest", "spine", part(sp, 0.5)],
		["neck", "chest", part(hd, 0.5)],
		["head", "neck", part(hd, 0.5)],
	]) {
		p = p.clone().add(CORE[name].clone().sub(CORE[prev]).applyQuaternion(q));
		q = q.clone().multiply(add);
		set(name, q, p);
		J[name] = p;
	}
	const chest = bones.chest;
	J.onChest = (at) =>
		v(at).sub(CORE.chest).applyQuaternion(chest.q).add(chest.p);
	J.dirChest = (d) => v(d).applyQuaternion(chest.q);
	for (const s of "lr") {
		J[`${s}Shoulder`] = J.onChest(SIDES[s].shoulder.toArray());
		J[`${s}Hip`] = SIDES[s].hip
			.clone()
			.sub(CORE.pelvis)
			.applyQuaternion(qp)
			.add(J.pelvis);
	}
	const limbs = exercise.limbs(k, J);
	const flip = (a) =>
		a && [-a[0], ...a.slice(1, 4), ...(a.length > 4 ? [-a[4]] : [])];
	limbs.r ??= Object.fromEntries(
		Object.entries(limbs.l).map(([n, a]) => [n, flip(a)]),
	);
	J.miss = 0;
	for (const s of "lr") {
		const L = limbs[s],
			S = SIDES[s],
			sign = s === "l" ? 1 : -1;
		const put = (name, rot, at) => set(`${s}_${name}`, rot, at);
		// arm; the shoulder blade lifts as the hand goes overhead
		const hand = v(L.hand),
			up = J.dirChest([0, 1, 0]);
		const lift = THREE.MathUtils.smoothstep(
			hand.clone().sub(J[`${s}Shoulder`]).normalize().dot(up),
			-0.1,
			1,
		);
		const root = J[`${s}Shoulder`]
			.clone()
			.addScaledVector(up, 0.05 * lift)
			.add(J.dirChest([-0.02 * lift * sign, 0, 0]));
		J[`${s}Shoulder`] = root;
		const a = reach(root, hand, ARM, v(L.elbow), true);
		const ua = frame(a.upper, a.hinge),
			fa = frame(a.lower, a.hinge);
		let ha = fa;
		if (L.thumb) {
			const y = a.lower.clone().negate(),
				t = v(L.thumb),
				z = t.addScaledVector(y, -t.dot(y)).normalize();
			ha = new THREE.Quaternion().setFromRotationMatrix(
				new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z),
			);
		}
		const wrist = a.mid.clone().addScaledVector(a.lower, LENGTHS.foreArm);
		const restArm = S.rot("upperArm");
		put(
			"shoulderMid",
			half(chest.q, ua.clone().multiply(restArm.clone().invert())),
			root,
		);
		put("upperArm", ua, root);
		put("elbowMid", half(ua, fa), a.mid);
		put("foreArm", fa, a.mid);
		put("foreTwist", half(fa, ha), wrist);
		put("hand", ha, wrist);
		J[`${s}Elbow`] = a.mid;
		J[`${s}Wrist`] = wrist;
		J[`${s}Hand`] = a.end;
		J[`${s}Thumb`] = new V3(0, 0, 1).applyQuaternion(ha);
		J[`${s}Fore`] = a.lower;
		// leg
		const [x, y, z, pitch = 0, yaw = 0] = L.foot;
		const g = reach(J[`${s}Hip`], new V3(x, y, z), LEG, v(L.knee), false);
		const th = frame(g.upper, g.hinge),
			sn = frame(g.lower, g.hinge);
		const foot = turn([pitch, yaw]);
		put("hipMid", half(qp, th), J[`${s}Hip`]);
		put("thigh", th, J[`${s}Hip`]);
		put("kneeMid", half(th, sn), g.mid);
		put("shin", sn, g.mid);
		put("foot", foot, g.end);
		const ball = g.end
			.clone()
			.add(S.ball.clone().sub(S.ankle).applyQuaternion(foot));
		put("toe", pitch > 0 && pitch < 76 ? turn([0, yaw]) : foot, ball);
		J[`${s}Knee`] = g.mid;
		J[`${s}Ankle`] = g.end;
		J[`${s}Ball`] = ball;
		J.miss = Math.max(J.miss, a.miss, g.miss);
	}
	return { bones, J };
}

function decode() {
	const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0)).buffer;
	const [n, m] = new Uint32Array(bytes, 0, 2);
	let o = 8;
	const take = (T, len) => {
		const a = new T(bytes, o, len);
		o += Math.ceil(a.byteLength / 4) * 4;
		return a;
	};
	const raw = take(Int16Array, n * 3),
		pos = Float32Array.from(raw, (x) => x / 16000);
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	g.setAttribute("rest", new THREE.BufferAttribute(pos, 3));
	const nor = take(Int8Array, n * 4),
		n3 = new Float32Array(n * 3);
	for (let i = 0; i < n; i++)
		for (let c = 0; c < 3; c++) n3[i * 3 + c] = nor[i * 4 + c] / 127;
	g.setAttribute("normal", new THREE.BufferAttribute(n3, 3));
	g.setAttribute(
		"skinIndex",
		new THREE.BufferAttribute(take(Uint8Array, n * 4), 4),
	);
	g.setAttribute(
		"skinWeight",
		new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true),
	);
	g.muscles = take(Uint8Array, n * 4);
	g.setAttribute("heat", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
	g.setIndex(new THREE.BufferAttribute(take(Uint16Array, m), 1));
	return g;
}

export class Figure {
	constructor() {
		this.geometry = decode();
		this.uniforms = {
			cSkin: { value: new THREE.Color() },
			cShorts: { value: new THREE.Color() },
			cShoe: { value: new THREE.Color() },
			cMain: { value: new THREE.Color() },
			cHelp: { value: new THREE.Color() },
			show: { value: 1 },
		};
		const material = new THREE.MeshStandardMaterial({
			roughness: 0.62,
			metalness: 0,
		});
		material.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, this.uniforms);
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					"#include <common>\nattribute vec3 rest; attribute vec2 heat; varying vec3 vRest; varying vec2 vHeat;",
				)
				.replace(
					"#include <begin_vertex>",
					"#include <begin_vertex>\nvRest = rest; vHeat = heat;",
				);
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					"#include <common>\nuniform vec3 cSkin, cShorts, cShoe, cMain, cHelp; uniform float show; varying vec3 vRest; varying vec2 vHeat;",
				)
				.replace(
					"#include <color_fragment>",
					`
					float w = fwidth(vRest.y) + 1e-5;
					float shorts = smoothstep(-w, w, vRest.y - 0.70 - 0.12 * max(0.0, abs(vRest.x) - 0.09)) * smoothstep(-w, w, 1.0 - vRest.y) * step(abs(vRest.x), 0.24);
					float shoe = smoothstep(-w, w, 0.088 + 0.12 * max(0.0, -vRest.z - 0.01) - vRest.y);
					vec3 c = mix(mix(cSkin, cShorts, shorts), cShoe, shoe);
					c = mix(c, cHelp, show * 0.9 * smoothstep(0.15, 0.75, vHeat.y));
					c = mix(c, cMain, show * smoothstep(0.15, 0.75, vHeat.x));
					diffuseColor.rgb = c;`,
				);
		};
		const bones = BONES.map(() => {
			const b = new THREE.Bone();
			b.matrixWorldAutoUpdate = false;
			return b;
		});
		const inverses = BONES.map((name) => {
			const side = name.match(/^([lr])_(.*)$/);
			const [at, rot] = side
				? [SIDES[side[1]].at[side[2]], SIDES[side[1]].rot(side[2])]
				: [CORE[name], new THREE.Quaternion()];
			// helpers at the elbow are half-way frames of two equal rest frames, so the same rest applies
			return new THREE.Matrix4().compose(at, rot, new V3(1, 1, 1)).invert();
		});
		this.mesh = new THREE.SkinnedMesh(this.geometry, material);
		this.mesh.bindMode = "detached";
		this.mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
		this.mesh.castShadow = this.mesh.receiveShadow = true;
		this.mesh.frustumCulled = false;
	}

	/** `armOnly`: "l" or "r" when one arm does the work, so the resting arm stays plain. */
	setMuscles(primary, secondary, armOnly) {
		const heat = this.geometry.attributes.heat,
			mu = this.geometry.muscles;
		const rest = this.geometry.attributes.rest,
			arm = /delts|biceps|triceps|forearms/;
		const amount = (i, all) => {
			const idle = armOnly && rest.getX(i) > 0 !== (armOnly === "l");
			const list = idle ? all.filter((m) => !arm.test(m)) : all;
			let best = 0;
			for (const q of [0, 2])
				if (list.includes(MUSCLES[mu[i * 4 + q]]))
					best = Math.max(best, mu[i * 4 + q + 1] / 255);
			return best;
		};
		for (let i = 0; i < heat.count; i++)
			heat.setXY(i, amount(i, primary), amount(i, secondary));
		heat.needsUpdate = true;
	}

	pose(bones) {
		BONES.forEach((name, i) => {
			const { q, p } = bones[name];
			this.mesh.skeleton.bones[i].matrixWorld.compose(p, q, new V3(1, 1, 1));
		});
	}
}
