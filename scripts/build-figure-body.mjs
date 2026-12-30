/**
 * Sculpts the 3D exercise figure from smooth-blended solids, meshes it
 * (surface nets), computes bone weights and muscle masks, and writes
 * src/assets/figure-body.bin. Everything is made here; no outside model.
 * Run: node scripts/build-figure-body.mjs
 */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import {
	REST_ARM_DIRECTION as ARM_DIR,
	CORE_BONES,
	FIGURE_MUSCLES as MUSCLES,
	REST_JOINTS as REST,
	SIDE_BONES,
} from "../src/lib/figure/skeleton.ts";

const BONES = [
	...CORE_BONES,
	...SIDE_BONES.map((bone) => `l_${bone}`),
	...SIDE_BONES.map((bone) => `r_${bone}`),
];
const POSITION_SCALE = 16000;

const CELL = Number(process.argv[2] ?? 0.0105);
const { hypot, min, max, abs, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const getStep = (a, b, v) => {
	const t = clamp((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const blendUnion = (a, b, k) => {
	const h = max(k - abs(a - b), 0) / k;
	return min(a, b) - (h * h * k) / 4;
};

const buildCone = (a, b, ra, rb) => {
	const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
	return (x, y, z) => {
		const px = x - a[0],
			py = y - a[1],
			pz = z - a[2];
		const t = clamp((px * d[0] + py * d[1] + pz * d[2]) / l2);
		return (
			hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - (ra + (rb - ra) * t)
		);
	};
};
// Ellipsoid with its long axis (ry) tilted: tz leans the top sideways, tx forwards (radians).
const buildBall = (c, r, tz = 0, tx = 0) => {
	const cz = Math.cos(tz),
		sz = Math.sin(tz),
		cx = Math.cos(tx),
		sx = Math.sin(tx);
	return (x, y, z) => {
		const px = x - c[0],
			y0 = y - c[1],
			z0 = z - c[2];
		const y1 = y0 * cx + z0 * sx,
			pz = -y0 * sx + z0 * cx;
		const qx = px * cz - y1 * sz,
			qy = px * sz + y1 * cz;
		const k0 = hypot(qx / r[0], qy / r[1], pz / r[2]);
		const k1 = hypot(qx / r[0] ** 2, qy / r[1] ** 2, pz / r[2] ** 2);
		return k1 < 1e-9 ? -min(...r) : (k0 * (k0 - 1)) / k1;
	};
};
const getArmPoint = (along, side = 0, fwd = 0) => {
	const s = REST.shoulder;
	// side: outwards, perpendicular to the arm
	return [
		s[0] + ARM_DIR[0] * along - ARM_DIR[1] * side,
		s[1] + ARM_DIR[1] * along + ARM_DIR[0] * side,
		s[2] + fwd,
	];
};
const TILT = (-35 * Math.PI) / 180;

// Everything is sculpted for the left side and evaluated at |x|.
const torso = [
	[buildBall([0, 1.285, -0.005], [0.158, 0.185, 0.108]), 0.03],
	[buildBall([0, 1.1, 0.0], [0.128, 0.15, 0.088]), 0.06],
	[buildBall([0, 0.955, -0.005], [0.158, 0.105, 0.1]), 0.05],
	[buildCone([0, 1.4, -0.03], [0.15, 1.418, -0.018], 0.06, 0.05), 0.05], // shoulder girdle
	[buildCone([0, 1.5, -0.03], [0.13, 1.435, -0.03], 0.048, 0.032), 0.05], // trapezius
	[buildCone([0, 1.42, -0.025], [0, 1.57, -0.005], 0.064, 0.058), 0.03],
	[buildBall([0.074, 1.345, 0.062], [0.1, 0.075, 0.041], 0.3), 0.045], // pecs
	[buildBall([0.125, 1.25, -0.045], [0.052, 0.135, 0.06], 0.2), 0.03], // lats
	[buildBall([0.075, 1.345, -0.088], [0.07, 0.085, 0.032], -0.2), 0.03], // upper back
	[
		buildCone([0.035, 1.02, -0.072], [0.035, 1.25, -0.085], 0.027, 0.025),
		0.025,
	], // spinal erectors
	[buildBall([0.036, 1.12, 0.074], [0.034, 0.12, 0.024]), 0.018], // abs
	[buildBall([0.078, 0.91, -0.078], [0.08, 0.092, 0.07]), 0.03], // glutes
];
const head = [
	[buildBall([0, 1.665, 0.005], [0.077, 0.1, 0.094]), 0.03],
	[buildBall([0, 1.605, 0.035], [0.054, 0.06, 0.058]), 0.035], // jaw
	[buildBall([0, 1.632, 0.099], [0.011, 0.02, 0.014], 0, -0.3), 0.018], // nose
	[buildBall([0.077, 1.64, -0.002], [0.01, 0.027, 0.018]), 0.008], // ears
];
const arm = [
	[buildCone(getArmPoint(0), getArmPoint(0.27), 0.05, 0.038), 0.03],
	[buildBall(getArmPoint(0.045, 0.014), [0.054, 0.085, 0.062], TILT), 0.03], // deltoid
	[buildBall(getArmPoint(0.165, 0, 0.026), [0.034, 0.085, 0.032], TILT), 0.02], // biceps
	[buildBall(getArmPoint(0.155, 0, -0.026), [0.037, 0.095, 0.034], TILT), 0.02], // triceps
	[buildCone(getArmPoint(0.275), getArmPoint(0.52), 0.038, 0.026), 0.02],
	[buildBall(getArmPoint(0.345, 0.004), [0.043, 0.085, 0.04], TILT), 0.02], // forearm
	// a closed fist: palm, curled fingers, thumb
	[buildBall(getArmPoint(0.595), [0.03, 0.05, 0.043], TILT), 0.016],
	[buildBall(getArmPoint(0.614, -0.018), [0.022, 0.036, 0.041], TILT), 0.012],
	[
		buildCone(
			getArmPoint(0.575, -0.012, 0.036),
			getArmPoint(0.612, -0.03, 0.03),
			0.015,
			0.012,
		),
		0.01,
	],
];
const [hx] = REST.hip;
const leg = [
	[buildCone([hx, 0.9, 0], [hx, 0.52, 0], 0.085, 0.053), 0.05],
	[buildBall([hx + 0.008, 0.72, 0.034], [0.066, 0.185, 0.052]), 0.025], // quads
	[buildBall([hx + 0.036, 0.61, 0.026], [0.03, 0.085, 0.034]), 0.02], // vastus lateralis
	[buildBall([hx - 0.03, 0.585, 0.03], [0.029, 0.062, 0.032]), 0.02], // vastus medialis
	[buildBall([hx, 0.7, -0.036], [0.06, 0.175, 0.046]), 0.025], // hamstrings
	[buildBall([hx - 0.034, 0.79, -0.002], [0.045, 0.12, 0.052]), 0.025], // adductors
	[buildBall([hx, 0.5, 0.018], [0.045, 0.05, 0.042]), 0.02], // knee
	[buildCone([hx, 0.48, -0.002], [hx, 0.1, -0.008], 0.048, 0.032), 0.03],
	[buildBall([hx + 0.018, 0.365, -0.03], [0.035, 0.098, 0.036]), 0.02], // calves
	[buildBall([hx - 0.018, 0.352, -0.03], [0.034, 0.1, 0.037]), 0.02],
	[buildCone([hx, 0.09, -0.01], [hx, 0.045, -0.035], 0.036, 0.036), 0.02], // heel
	[buildCone([hx, 0.062, 0.0], [hx + 0.006, 0.038, 0.13], 0.04, 0.032), 0.03],
	[buildBall([hx + 0.008, 0.034, 0.125], [0.047, 0.032, 0.065]), 0.02], // toes
];
const evaluateSet = (set, x, y, z) => {
	let d = set[0][0](x, y, z);
	for (let i = 1; i < set.length; i++)
		d = blendUnion(d, set[i][0](x, y, z), set[i][1]);
	return d;
};
const getTorsoDistance = (x, y, z) =>
	blendUnion(evaluateSet(torso, x, y, z), evaluateSet(head, x, y, z), 0.025);
const getDistance = (X, y, z) => {
	const x = sqrt(X * X + 1e-6); // softens the centre crease
	let d = getTorsoDistance(x, y, z);
	if (y > 0.7) d = blendUnion(d, evaluateSet(arm, x, y, z), 0.03);
	if (y < 1.1) d = blendUnion(d, evaluateSet(leg, x, y, z), 0.035);
	// soles are flat
	return max(d, 0.004 - y);
};

// --- surface nets -----------------------------------------------------------
const lo = [-0.62, -0.03, -0.22],
	hi = [0.62, 1.82, 0.26];
const N = lo.map((l, i) => Math.ceil((hi[i] - l) / CELL) + 1);
const getCellId = (i, j, k) => i + N[0] * (j + N[1] * k);
const field = new Float32Array(N[0] * N[1] * N[2]);
for (let k = 0; k < N[2]; k++)
	for (let j = 0; j < N[1]; j++)
		for (let i = 0; i < N[0]; i++)
			field[getCellId(i, j, k)] = getDistance(
				lo[0] + i * CELL,
				lo[1] + j * CELL,
				lo[2] + k * CELL,
			);
const verts = [],
	cellVert = new Int32Array(field.length).fill(-1),
	tris = [];
const getGradient = (p) => {
	const e = 0.002,
		g = [0, 1, 2].map((a) => {
			const q = [...p],
				r = [...p];
			q[a] += e;
			r[a] -= e;
			return getDistance(...q) - getDistance(...r);
		});
	const l = hypot(...g) || 1;
	return g.map((v) => v / l);
};
for (let k = 0; k < N[2] - 1; k++)
	for (let j = 0; j < N[1] - 1; j++)
		for (let i = 0; i < N[0] - 1; i++) {
			const c = [];
			for (let b = 0; b < 8; b++)
				c.push(field[getCellId(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]);
			const inside = c.filter((v) => v < 0).length;
			if (!inside || inside === 8) continue;
			let n = 0;
			const p = [0, 0, 0];
			for (let a = 0; a < 8; a++)
				for (const bit of [1, 2, 4]) {
					const b = a | bit;
					if (b === a || c[a] < 0 === c[b] < 0) continue;
					const t = c[a] / (c[a] - c[b]);
					n++;
					for (let q = 0; q < 3; q++) {
						const av = (a >> q) & 1,
							bv = (b >> q) & 1;
						p[q] += av + (bv - av) * t;
					}
				}
			let v = [i, j, k].map((c0, q) => lo[q] + (c0 + p[q] / n) * CELL);
			for (let r = 0; r < 2; r++) {
				const g = getGradient(v),
					d = clamp(getDistance(...v), -CELL / 2, CELL / 2);
				v = v.map((x, q) => x - g[q] * d);
			}
			cellVert[getCellId(i, j, k)] = verts.length;
			verts.push(v);
		}
for (let k = 1; k < N[2] - 1; k++)
	for (let j = 1; j < N[1] - 1; j++)
		for (let i = 1; i < N[0] - 1; i++) {
			const s0 = field[getCellId(i, j, k)] < 0;
			const quads = [
				[
					[i + 1, j, k],
					[
						[i, j, k],
						[i, j - 1, k],
						[i, j - 1, k - 1],
						[i, j, k - 1],
					],
				],
				[
					[i, j + 1, k],
					[
						[i, j, k],
						[i, j, k - 1],
						[i - 1, j, k - 1],
						[i - 1, j, k],
					],
				],
				[
					[i, j, k + 1],
					[
						[i, j, k],
						[i - 1, j, k],
						[i - 1, j - 1, k],
						[i, j - 1, k],
					],
				],
			];
			for (const [n, q] of quads) {
				if (s0 === field[getCellId(...n)] < 0) continue;
				const [a, b, c, d] = q.map((v) => cellVert[getCellId(...v)]);
				if (s0) tris.push(a, d, c, a, c, b);
				else tris.push(a, b, c, a, c, d);
			}
		}
// make sure triangles face outwards
{
	const [a, b, c] = tris.slice(0, 3).map((i) => verts[i]);
	const u = b.map((v, i) => v - a[i]),
		w = c.map((v, i) => v - a[i]);
	const n = [
			u[1] * w[2] - u[2] * w[1],
			u[2] * w[0] - u[0] * w[2],
			u[0] * w[1] - u[1] * w[0],
		],
		g = getGradient(a);
	if (n[0] * g[0] + n[1] * g[1] + n[2] * g[2] < 0)
		for (let i = 0; i < tris.length; i += 3)
			[tris[i], tris[i + 1]] = [tris[i + 1], tris[i]];
}

// --- bone weights -----------------------------------------------------------
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
// Splits weight along a chain: [bone, joint position] with a half-way helper bone at each joint.
const getRamp = (s, r) => {
	// parent, helper, child
	const t = clamp((s + r) / (2 * r));
	const child = getStep(0.4, 1, t),
		parent = 1 - getStep(0, 0.6, t);
	return [parent, 1 - child - parent, child];
};
const weigh = ([X, y, z]) => {
	const w = new Float32Array(BONES.length),
		x = abs(X),
		S = X >= 0 ? "l_" : "r_";
	const s = REST.shoulder;
	const along = (x - s[0]) * ARM_DIR[0] + (y - s[1]) * ARM_DIR[1];
	const dT = evaluateSet(torso.slice(0, 6), x, y, z),
		dA = evaluateSet(arm.slice(0, 5), x, y, z);
	const A =
		y > 0.7 && y < 1.56
			? getStep(-0.02, 0.03, dT - dA + clamp(along, 0, 0.1) * 0.15)
			: 0;
	const add = (b, v) => {
		w[B[b]] += v;
	};
	const L = (b, v) => {
		add(S + b, v);
	};
	if (A > 0) {
		const [p, h, c] = getRamp(along - 0.02, 0.075);
		add("chest", A * p);
		L("shoulderMid", A * h);
		const [u, eh, f] = getRamp(along - 0.285, 0.05);
		L("upperArm", A * c * u);
		L("elbowMid", A * c * eh);
		const [f1, tw, hd] = getRamp(along - 0.45, 0.1);
		L("foreArm", A * c * f * f1);
		L("foreTwist", A * c * f * tw);
		L("hand", A * c * f * hd);
	}
	const T = 1 - A;
	if (T <= 0) return w;
	if (y < 0.995) {
		// The crease of the hip slopes: higher at the front of the thigh, lower at the glutes.
		const [p, h, c] = getRamp(0.905 + z * 0.35 - y, 0.085);
		add("pelvis", T * p);
		L("hipMid", T * h);
		const [t, kh, sn] = getRamp(0.5 - y, 0.06);
		L("thigh", T * c * t);
		L("kneeMid", T * c * kh);
		const ft = getStep(0.115, 0.07, y);
		L("shin", T * c * sn * (1 - ft));
		const toe = getStep(0.09, 0.13, z);
		L("foot", T * c * sn * ft * (1 - toe));
		L("toe", T * c * sn * ft * toe);
	} else {
		const a = getStep(0.98, 1.09, y),
			b = getStep(1.09, 1.24, y),
			n = getStep(1.45, 1.51, y),
			h = getStep(1.53, 1.59, y);
		add("pelvis", T * (1 - a));
		add("spine", T * a * (1 - b));
		add("chest", T * b * (1 - n));
		add("neck", T * n * (1 - h));
		add("head", T * n * h);
	}
	return w;
};
let W = verts.map(weigh);
const near = verts.map(() => new Set());
for (let i = 0; i < tris.length; i += 3)
	for (let a = 0; a < 3; a++)
		for (let b = 0; b < 3; b++) if (a !== b) near[tris[i + a]].add(tris[i + b]);
for (let pass = 0; pass < 14; pass++)
	W = W.map((w, i) => {
		const o = new Float32Array(w.length),
			ns = [...near[i]];
		for (let b = 0; b < o.length; b++) {
			let m = 0;
			for (const n of ns) m += W[n][b];
			o[b] = w[b] * 0.4 + (0.6 * m) / ns.length;
		}
		return o;
	});

// --- muscle masks -----------------------------------------------------------
const zone = {
	chest: ([x, y, z]) =>
		max(
			buildBall([0.082, 1.345, 0.07], [0.09, 0.066, 0.05], 0.3)(x, y, z),
			0.02 - z,
		),
	lats: ([x, y, z]) =>
		max(
			buildBall([0.118, 1.2, -0.055], [0.075, 0.17, 0.075], 0.3)(x, y, z),
			z - 0.012,
		),
	"upper-back": ([x, y, z]) =>
		max(
			min(
				buildBall([0.07, 1.335, -0.09], [0.1, 0.115, 0.06], -0.1)(x, y, z),
				buildCone([0, 1.5, -0.035], [0.12, 1.44, -0.04], 0.042, 0.03)(x, y, z),
				buildCone([0.02, 1.25, -0.1], [0.02, 1.45, -0.08], 0.03, 0.04)(x, y, z),
			),
			z + 0.005,
		),
	"lower-back": (p) =>
		buildCone([0.032, 0.99, -0.078], [0.034, 1.17, -0.085], 0.034, 0.026)(...p),
	"front-delts": ([x, y, z]) => max(arm[1][0](x, y, z), 0.022 - z),
	"side-delts": ([x, y, z]) => max(arm[1][0](x, y, z), z - 0.022, -0.036 - z),
	"rear-delts": ([x, y, z]) => max(arm[1][0](x, y, z), z + 0.036),
	biceps: ([x, y, z]) =>
		max(
			buildCone(
				getArmPoint(0.11, 0, 0.026),
				getArmPoint(0.235, 0, 0.022),
				0.034,
				0.024,
			)(x, y, z),
			0.004 - z,
		),
	triceps: ([x, y, z]) =>
		max(
			buildCone(
				getArmPoint(0.085, 0.004, -0.03),
				getArmPoint(0.235, 0, -0.022),
				0.04,
				0.026,
			)(x, y, z),
			z + 0.022,
		),
	forearms: (p) =>
		buildCone(getArmPoint(0.315), getArmPoint(0.47), 0.043, 0.027)(...p),
	abs: ([x, y, z]) =>
		max(
			min(
				torso[10][0](x, y, z),
				buildBall([0.085, 1.1, 0.045], [0.05, 0.1, 0.045])(x, y, z),
			),
			0.02 - z,
		),
	glutes: ([x, y, z]) => max(torso[11][0](x, y, z), z + 0.012),
	quads: ([x, y, z]) =>
		max(
			buildBall([hx + 0.01, 0.725, 0.03], [0.088, 0.185, 0.085])(x, y, z),
			0.004 - z,
		),
	hamstrings: ([x, y, z]) =>
		max(buildBall([hx, 0.69, -0.04], [0.085, 0.165, 0.08])(x, y, z), z + 0.02),
	adductors: ([x, y, z]) => max(leg[5][0](x, y, z), abs(z) - 0.034),
	calves: ([x, y, z]) =>
		max(min(leg[8][0](x, y, z), leg[9][0](x, y, z)), z + 0.006),
};
const masks = verts.map(([x, y, z]) =>
	MUSCLES.map((m) => {
		const d = zone[m]([abs(x), y, z]);
		return 1 - getStep(-0.002, 0.016, d);
	}),
);

// --- write: the layout `decodeFigureBody` in src/lib/figure/body.ts reads ---
const V = verts.length;
if (V > 0xffff) throw new Error("Too many vertices for 16-bit triangles");
const getLowBytes = (list) => Buffer.from(list.map((n) => n & 255));
const getHighBytes = (list) => Buffer.from(list.map((n) => (n >> 8) & 255));
// Differences between neighbours, low bytes then high bytes: compresses far better.
const getDeltas = (list) => {
	const d = list.map((n, i) => (n - (i ? list[i - 1] : 0)) & 0xffff);
	return Buffer.concat([getLowBytes(d), getHighBytes(d)]);
};
const boneIds = [],
	boneWeights = [],
	muscles = [];
for (let i = 0; i < V; i++) {
	const top = [...W[i]]
		.map((w, b) => [w, b])
		.sort((a, b) => b[0] - a[0])
		.slice(0, 4);
	const sum = top.reduce((s, t) => s + t[0], 0);
	const shares = top.map(([w]) => Math.round((w / sum) * 255));
	shares[0] += 255 - shares.reduce((s, n) => s + n, 0);
	boneIds.push(top.map(([, b], q) => (shares[q] ? b : 0)));
	boneWeights.push(shares);
	// the two strongest muscles here: id, amount, id, amount
	const [m1, m2] = masks[i]
		.map((m, id) => [Math.round(m * 255), id])
		.sort((a, b) => b[0] - a[0]);
	muscles.push([m1[0] ? m1[1] : 0, m1[0], m2[0] ? m2[1] : 0, m2[0]]);
}
const getPlane = (rows, q) => Buffer.from(rows.map((r) => r[q]));
const header = Buffer.alloc(8);
header.writeUInt32LE(V, 0);
header.writeUInt32LE(tris.length, 4);
const raw = Buffer.concat([
	header,
	...[0, 1, 2].map((q) =>
		getDeltas(verts.map((v) => Math.round(v[q] * POSITION_SCALE))),
	),
	...[boneIds, boneWeights, muscles].flatMap((rows) =>
		[0, 1, 2, 3].map((q) => getPlane(rows, q)),
	),
	getDeltas([...tris]),
]);
const out = gzipSync(raw, { level: 9 });
writeFileSync(new URL("../src/assets/figure-body.bin", import.meta.url), out);
console.log(
	`${V} vertices, ${tris.length / 3} triangles, ${(out.length / 1024).toFixed(0)} KB`,
);
