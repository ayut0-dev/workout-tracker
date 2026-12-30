// Each exercise is a few lines: where the hips are, and what the hands and feet hold on to.
// k runs 0 -> 1 -> 0 over a rep (-1 -> 1 -> -1 for `sway`). Metres and degrees. See solve() in figure.js.
import { ARM_REACH } from "./figure.js";

const mix = (a, b, k) =>
	Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : a + (b - a) * k;
const sin = (d) => Math.sin((d * Math.PI) / 180),
	cos = (d) => Math.cos((d * Math.PI) / 180);
/** Height at which a straight arm from `s` reaches a hand at x, z. */
const straight = (s, x, z, way) =>
	s.y + way * Math.sqrt(ARM_REACH ** 2 - (x - s.x) ** 2 - (z - s.z) ** 2);
const between = (J) => J.lHand.clone().add(J.rHand).multiplyScalar(0.5);

export const EXERCISES = [
	{
		name: "Squat (Barbell)",
		primary: ["quads", "glutes"],
		secondary: ["adductors", "hamstrings", "lower-back"],
		tempo: [1.5, 0.25, 1.1, 0.45],
		words: ["Lower", "Drive up"],
		view: [55, 8],
		body(k) {
			const lean = mix(3, 41, k);
			// the bar stays over the middle of the foot
			return {
				pelvis: [0, mix(0.94, 0.485, k), 0.075 - 0.47 * sin(lean)],
				turn: [lean],
				spine: [mix(2, -5, k)],
				head: [mix(-3, -26, k)],
			};
		},
		limbs: (_, J) => ({
			l: {
				hand: J.onChest([0.4, 1.435, -0.125]).toArray(),
				elbow: J.dirChest([0.35, -1, -0.55]).toArray(),
				thumb: [-1, 0, 0],
				foot: [0.17, 0.085, 0, 0, 14],
				knee: [0.42, 0, 1],
			},
		}),
		props: [["barbell", {}, (J) => ({ at: J.onChest([0, 1.435, -0.125]) })]],
	},
	{
		name: "Bench Press (Barbell)",
		primary: ["chest"],
		secondary: ["front-delts", "triceps"],
		tempo: [1.4, 0.3, 1.0, 0.5],
		words: ["Lower", "Press"],
		view: [50, 22],
		body: () => ({
			pelvis: [0, 0.56, 0.16],
			turn: [-93],
			spine: [-6],
			head: [8],
		}),
		limbs(k, J) {
			const top = straight(J.lShoulder, 0.4, -0.31, 1);
			// the bar travels in a shallow arc: chest to over the shoulders
			return {
				l: {
					hand: [
						0.4,
						mix(top, 0.715, k),
						mix(-0.31, -0.2, Math.sin((k * Math.PI) / 2)),
					],
					elbow: [0.75, -1, 0.55],
					thumb: [-1, 0, 0],
					foot: [0.27, 0.085, 0.44, 0, 18],
					knee: [0.45, 1, 0.8],
				},
			};
		},
		props: [
			["bench", { length: 1.25 }, () => ({ at: [0, 0, -0.24] })],
			["barbell", {}, (J) => ({ at: between(J) })],
		],
	},
	{
		name: "Romanian Deadlift (Barbell)",
		primary: ["hamstrings", "glutes"],
		secondary: ["lower-back", "forearms"],
		tempo: [1.6, 0.2, 1.1, 0.4],
		words: ["Hinge back", "Stand tall"],
		view: [68, 6],
		body: (k) => ({
			pelvis: [0, mix(0.94, 0.86, k), mix(0.0, -0.24, k)],
			turn: [mix(0, 74, k)],
			spine: [mix(0, -3, k)],
			head: [mix(0, -22, k)],
		}),
		limbs(k, J) {
			const z = mix(0.115, 0.085, k);
			return {
				l: {
					hand: [0.25, straight(J.lShoulder, 0.25, z, -1), z],
					elbow: [0.6, 0, -1],
					thumb: [-1, 0, 0],
					foot: [0.105, 0.085, 0, 0, 6],
					knee: [0.1, 0, 1],
				},
			};
		},
		props: [["barbell", {}, (J) => ({ at: between(J) })]],
	},
	{
		name: "Lat Pulldown (Cable)",
		primary: ["lats"],
		secondary: ["biceps", "upper-back", "rear-delts"],
		tempo: [1.0, 0.35, 1.5, 0.4],
		words: ["Pull", "Let it rise"],
		view: [-142, 10],
		body: (k) => ({
			pelvis: [0, 0.625, -0.02],
			turn: [mix(-3, -14, k)],
			spine: [mix(0, -6, k)],
			head: [mix(-6, 6, k)],
		}),
		limbs(k, J) {
			const top = straight(
				{ ...J.lShoulder, y: J.lShoulder.y + 0.045, x: 0.16, z: J.lShoulder.z },
				0.4,
				0.06,
				1,
			);
			return {
				l: {
					hand: [0.4, mix(top, 1.115, k), mix(0.06, 0.1, k)],
					elbow: mix([0.5, -0.4, 0.3], [0.35, -1, -0.35], k),
					thumb: [-1, 0, 0],
					foot: [0.13, 0.085, 0.4, 0, 6],
					knee: [0.12, 1, 0.8],
				},
			};
		},
		props: [
			["pulldownSeat", {}, () => ({ at: [0, 0, 0] })],
			["pulldownBar", {}, (J) => ({ at: between(J) })],
			["cable", {}, (J) => ({ from: between(J), to: [0, 2.12, 0.06] })],
		],
	},
	{
		name: "Half-Kneeling Single-Arm Dumbbell Press",
		current: true,
		armOnly: "r",
		primary: ["front-delts", "side-delts", "triceps"],
		secondary: ["abs", "glutes", "upper-back", "chest"],
		tempo: [1.0, 0.35, 1.8, 0.4],
		words: ["Press", "Lower"],
		view: [-48, 8],
		body: () => ({ pelvis: [0, 0.515, 0], turn: [0] }),
		// the weight is on the front-foot side; a band pulls the other hand towards it
		limbs: (k, J) => ({
			l: {
				hand: [0.1, 0.99, 0.3],
				elbow: [1, -0.7, -0.2],
				thumb: [0, 1, 0.2],
				foot: [0.1, 0.165, -0.39, 68, 0],
				knee: [0, -1, 1],
			},
			r: {
				hand: [
					mix(-0.27, -0.19, k),
					mix(
						1.05,
						straight(
							{ x: -0.16, y: J.rShoulder.y + 0.045, z: J.rShoulder.z },
							-0.19,
							0,
							1,
						),
						k,
					),
					mix(0.09, 0, k),
				],
				elbow: mix([-0.45, -1, 0.35], [-0.9, -0.2, 0.7], k),
				thumb: mix([0.35, 0, -1], [1, 0, -0.35], k),
				foot: [-0.12, 0.085, 0.45, 0, -4],
				knee: [-0.1, 1, 1],
			},
		}),
		props: [
			["dumbbell", {}, (J) => ({ at: J.rHand, axis: J.rThumb })],
			["mat", { length: 1.3 }, () => ({ at: [0, -0.012, 0] })],
			["band", {}, (J) => ({ from: J.lHand, to: [-0.95, 0.12, 0.25] })],
			["anchor", {}, () => ({ at: [-0.95, 0, 0.25] })],
		],
	},
	{
		name: "Inverted Row",
		current: true,
		primary: ["lats", "upper-back"],
		secondary: ["rear-delts", "biceps", "forearms", "abs", "glutes"],
		tempo: [1.0, 0.35, 1.4, 0.4],
		words: ["Pull", "Lower"],
		view: [62, 10],
		body(k) {
			const a = mix(0, 28, k); // knees to shoulders stay one line, turning about the knees
			return {
				pelvis: [0, 0.495 + 0.45 * sin(a), 0.92 - 0.45 * cos(a)],
				turn: [a - 90],
				head: [6],
			};
		},
		limbs: (k) => ({
			l: {
				hand: [0.29, 1.075, 0.05],
				elbow: mix([0.6, -1, 0.3], [0.65, -1, 0.5], k),
				thumb: [-1, 0, 0],
				foot: [0.11, 0.085, 0.92, 0, 5],
				knee: [0, 1, 0.6],
			},
		}),
		props: [
			["bar", { length: 1.3 }, () => ({ at: [0, 1.075, 0.05] })],
			["posts", {}, () => ({ at: [0, 0, 0.05] })],
		],
	},
	{
		name: "Supine Windshield Wiper (Kettlebell + Roller)",
		current: true,
		primary: ["glutes"],
		secondary: ["adductors", "abs", "front-delts", "forearms"],
		tempo: [1.7, 0.35, 1.7, 0.35],
		sway: true,
		words: ["Left", "Right"],
		view: [38, 26],
		body: (k) => ({
			pelvis: [0, 0.135, 0.1],
			turn: [-90, 0, 0, -20 * k],
			spine: [0, 20 * k, 0],
			head: [4],
		}),
		limbs(k, J) {
			const a = 66 * k,
				up = [sin(a), cos(a)],
				c = J.lHip.clone().add(J.rHip).multiplyScalar(0.5);
			const leg = (s) => {
				const x = c.x + up[0] * 0.41 + up[1] * 0.135 * s,
					y = c.y + up[1] * 0.41 - up[0] * 0.135 * s;
				return { foot: [x, y, c.z + 0.4, 5, 0], knee: [up[0], up[1], 0.12] };
			};
			const arm = (s) => ({
				hand: [
					0.043 * s,
					straight(J.lShoulder, 0.043, -0.33, 1) - 0.006,
					-0.33,
				],
				elbow: [s, -0.3, 0.35],
				thumb: [0, 0, -1],
			});
			return { l: { ...arm(1), ...leg(1) }, r: { ...arm(-1), ...leg(-1) } };
		},
		props: [
			["mat", {}, () => ({ at: [0, 0, 0.0] })],
			["kettlebell", {}, (J) => ({ at: between(J) })],
			[
				"roller",
				{ length: 0.17 },
				(J) => ({
					at: J.lKnee.clone().add(J.rKnee).multiplyScalar(0.5),
					axis: J.lKnee.clone().sub(J.rKnee),
				}),
			],
		],
	},
];
