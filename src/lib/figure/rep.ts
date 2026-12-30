/** The rep clock: how far into the movement the figure is at a given time. */

/** Seconds for the first move, the hold at its end, the way back, and the hold at the start. */
export type Tempo = readonly [number, number, number, number];

export interface RepTiming {
	tempo: Tempo;
	/** Swings between two ends (-1 and 1) instead of start and end (0 and 1). */
	sway?: boolean;
	/** Runs evenly from 0 to 1 and starts over, for steps, circles and jumps. */
	cycle?: boolean;
}

export interface RepMoment {
	/** Position in the movement: 0 to 1, or -1 to 1 for a sway. */
	k: number;
	/** 0 during the first move and its hold, 1 on the way back. */
	phase: 0 | 1;
}

/** Starts and stops gently (zero speed and acceleration at both ends). */
function easeInOut(t: number): number {
	return t * t * t * (t * (6 * t - 15) + 10);
}

export function getRepSeconds({ tempo }: RepTiming): number {
	return tempo[0] + tempo[1] + tempo[2] + tempo[3];
}

export function getRepMoment(timing: RepTiming, seconds: number): RepMoment {
	const [out, hold, back] = timing.tempo;
	const total = getRepSeconds(timing);
	const t = ((seconds % total) + total) % total;
	if (timing.cycle) return { k: t / total, phase: t < total / 2 ? 0 : 1 };
	let progress = 0;
	if (t < out) progress = easeInOut(t / out);
	else if (t < out + hold) progress = 1;
	else if (t < out + hold + back)
		progress = 1 - easeInOut((t - out - hold) / back);
	return {
		k: timing.sway ? progress * 2 - 1 : progress,
		phase: t < out + hold ? 0 : 1,
	};
}
