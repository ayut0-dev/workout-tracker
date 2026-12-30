// Checks every exercise over a whole rep: hands and feet reach what they hold
// (no slipping), nothing sinks through the floor, and no joint jumps.
// Run: node check.mjs   (needs `three` to resolve)
import { EXERCISES } from "./exercises.js";
import { solve } from "./figure.js";
import { repAt, repSeconds } from "./stage.js";

let bad = 0;
for (const e of EXERCISES) {
	let miss = 0,
		low = 9,
		jump = 0,
		before;
	const cycle = repSeconds(e),
		dt = 1 / 60;
	for (let t = 0; t <= cycle + dt; t += dt) {
		const { J } = solve(e, repAt(e, t).k);
		miss = Math.max(miss, J.miss);
		const joints = Object.entries(J).filter(
			([n, p]) => p.isVector3 && !/Thumb|Fore/.test(n),
		);
		for (const [, p] of joints) low = Math.min(low, p.y);
		if (before)
			for (const [n, p] of joints)
				jump = Math.max(jump, p.distanceTo(before[n]));
		before = J;
	}
	const ok = miss < 0.003 && low > 0.02 && jump < 0.05;
	if (!ok) bad++;
	process.stdout.write(
		`${ok ? "ok  " : "FAIL"} ${e.name}: reach error ${(miss * 1000).toFixed(1)} mm, lowest joint ${(low * 100).toFixed(1)} cm, fastest ${(jump * 60).toFixed(1)} m/s\n`,
	);
}
process.exit(bad ? 1 : 0);
