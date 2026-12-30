// Equipment, built from a few primitives. Each builder returns a THREE.Group;
// long items lie along X with their centre (or grip) at the origin.
import * as THREE from "three";

export const materials = {
	steel: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.35 }),
	dark: new THREE.MeshStandardMaterial({ roughness: 0.7 }),
	foam: new THREE.MeshStandardMaterial({ roughness: 0.8 }),
	pad: new THREE.MeshStandardMaterial({ roughness: 0.85 }),
};
const add = (
	g,
	geometry,
	material,
	[x, y, z] = [0, 0, 0],
	[rx, ry, rz] = [0, 0, 0],
) => {
	const m = new THREE.Mesh(geometry, materials[material]);
	m.position.set(x, y, z);
	m.rotation.set(rx, ry, rz);
	m.castShadow = m.receiveShadow = true;
	g.add(m);
	return m;
};
const Q = Math.PI / 2;
const tube = (r, l, r2 = r) => new THREE.CylinderGeometry(r, r2, l, 36);
/** A bevelled box, so pads look upholstered. */
const cushion = (w, h, d, r = 0.02) => {
	const s = new THREE.Shape(),
		x = w / 2 - r,
		y = d / 2 - r;
	s.moveTo(-x, -y - r);
	s.lineTo(x, -y - r);
	s.quadraticCurveTo(x + r, -y - r, x + r, -y);
	s.lineTo(x + r, y);
	s.quadraticCurveTo(x + r, y + r, x, y + r);
	s.lineTo(-x, y + r);
	s.quadraticCurveTo(-x - r, y + r, -x - r, y);
	s.lineTo(-x - r, -y);
	s.quadraticCurveTo(-x - r, -y - r, -x, -y - r);
	const b = Math.min(0.014, h / 3);
	const g = new THREE.ExtrudeGeometry(s, {
		depth: h - 2 * b,
		bevelSize: b,
		bevelThickness: b,
		bevelOffset: -b,
		bevelSegments: 4,
		curveSegments: 8,
	});
	return g.rotateX(Q).translate(0, h / 2 - b, 0);
};

export const build = {
	barbell({ plate = 0.225 } = {}) {
		const g = new THREE.Group();
		add(g, tube(0.014, 1.32), "steel", [0, 0, 0], [0, 0, Q]);
		for (const s of [-1, 1]) {
			add(g, tube(0.025, 0.36), "steel", [s * 0.84, 0, 0], [0, 0, Q]);
			if (plate) {
				add(g, tube(plate, 0.036), "dark", [s * 0.7, 0, 0], [0, 0, Q]);
				add(
					g,
					new THREE.TorusGeometry(plate - 0.012, 0.017, 12, 48),
					"dark",
					[s * 0.72, 0, 0],
					[0, Q, 0],
				);
				add(g, tube(plate * 0.34, 0.05), "steel", [s * 0.705, 0, 0], [0, 0, Q]);
				add(g, tube(plate * 0.72, 0.03), "dark", [s * 0.75, 0, 0], [0, 0, Q]);
			}
		}
		return g;
	},
	bar({ length = 1.2, radius = 0.015 } = {}) {
		const g = new THREE.Group();
		add(g, tube(radius, length), "steel", [0, 0, 0], [0, 0, Q]);
		return g;
	},
	pulldownBar() {
		const g = build.bar({ length: 0.9 });
		for (const s of [-1, 1])
			add(
				g,
				tube(0.016, 0.2),
				"dark",
				[s * 0.535, -0.035, 0],
				[0, 0, Q - s * 0.4],
			);
		add(g, tube(0.008, 0.07), "steel", [0, 0.035, 0]);
		return g;
	},
	dumbbell() {
		const g = new THREE.Group();
		add(g, tube(0.014, 0.16), "steel", [0, 0, 0], [0, 0, Q]);
		for (const s of [-1, 1])
			add(
				g,
				new THREE.CylinderGeometry(0.055, 0.055, 0.085, 6),
				"dark",
				[s * 0.108, 0, 0],
				[0, 0, Q],
			);
		return g;
	},
	kettlebell() {
		// upside down: held by the handle, bell above
		const g = new THREE.Group();
		add(g, new THREE.TorusGeometry(0.05, 0.014, 14, 36), "dark", [0, 0.03, 0]);
		add(g, new THREE.SphereGeometry(0.092, 36, 28), "dark", [0, 0.155, 0]);
		return g;
	},
	roller({ length = 0.2 } = {}) {
		const g = new THREE.Group();
		add(g, tube(0.07, length), "foam", [0, 0, 0], [0, 0, Q]);
		return g;
	},
	bench({ length = 1.2, top = 0.45 } = {}) {
		const g = new THREE.Group();
		add(g, cushion(0.29, 0.075, length), "pad", [0, top - 0.0375, 0]);
		add(g, new THREE.BoxGeometry(0.06, 0.05, length * 0.86), "dark", [
			0,
			top - 0.1,
			0,
		]);
		for (const s of [-1, 1]) {
			add(g, new THREE.BoxGeometry(0.05, top - 0.12, 0.05), "dark", [
				0,
				(top - 0.12) / 2,
				s * length * 0.38,
			]);
			add(g, new THREE.BoxGeometry(0.42, 0.04, 0.06), "dark", [
				0,
				0.02,
				s * length * 0.38,
			]);
		}
		return g;
	},
	mat({ length = 1.9 } = {}) {
		const g = new THREE.Group();
		add(g, cushion(0.72, 0.024, length, 0.03), "pad", [0, 0.012, 0]);
		return g;
	},
	posts({ width = 1.16, height = 1.5 } = {}) {
		const g = new THREE.Group();
		for (const s of [-1, 1]) {
			add(g, new THREE.BoxGeometry(0.055, height, 0.055), "dark", [
				(s * width) / 2,
				height / 2,
				0,
			]);
			add(g, new THREE.BoxGeometry(0.06, 0.04, 0.6), "dark", [
				(s * width) / 2,
				0.02,
				0,
			]);
		}
		return g;
	},
	pulldownSeat({ top = 0.5, pad = 0.71 } = {}) {
		const g = new THREE.Group();
		add(g, cushion(0.32, 0.07, 0.36), "pad", [0, top - 0.035, -0.02]);
		add(g, new THREE.BoxGeometry(0.06, top - 0.07, 0.06), "dark", [
			0,
			(top - 0.07) / 2,
			0,
		]);
		add(g, new THREE.BoxGeometry(0.06, 0.05, 0.85), "dark", [0, 0.025, 0.3]);
		add(g, new THREE.BoxGeometry(0.06, 2.2, 0.08), "dark", [0, 1.1, 0.72]);
		add(g, new THREE.BoxGeometry(0.05, 0.06, 0.72), "dark", [0, 2.18, 0.4]);
		add(g, tube(0.06, 0.03), "steel", [0, 2.12, 0.1], [0, 0, Q]);
		add(g, tube(0.052, 0.48), "pad", [0, pad, 0.27], [0, 0, Q]);
		add(g, new THREE.BoxGeometry(0.04, 0.04, 0.45), "dark", [0, pad, 0.49]);
		return g;
	},
	band() {
		const g = new THREE.Group();
		add(g, tube(0.009, 1).translate(0, 0.5, 0), "foam");
		return g;
	},
	anchor() {
		const g = new THREE.Group();
		add(g, new THREE.BoxGeometry(0.07, 0.4, 0.07), "dark", [-0.03, 0.2, 0]);
		add(g, new THREE.BoxGeometry(0.22, 0.03, 0.3), "dark", [-0.05, 0.015, 0]);
		return g;
	},
	cable() {
		const g = new THREE.Group();
		add(g, tube(0.004, 1).translate(0, 0.5, 0), "steel");
		return g;
	},
};
