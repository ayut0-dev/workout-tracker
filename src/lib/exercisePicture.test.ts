import { describe, expect, it } from "vitest";
import { ANIMATION_JOINTS } from "../db/constants";
import type { ExerciseAnimation } from "../db/types";
import { findExercisePicture } from "./exercisePicture";

const animation: ExerciseAnimation = {
	exerciseId: "x",
	durationMs: 2000,
	box: [0.8, 1],
	ground: 0.9,
	joints: [...ANIMATION_JOINTS],
	farSide: "r",
	frames: [],
	props: [],
};
/** Every exercise with bundled photos has a figure, so its photos are only a fallback. */
const NAME_WITH_PHOTOS = "Deadlift (Barbell)";
const OWN_EXERCISE = "My Garage Row";

describe("findExercisePicture", () => {
	it("shows the stored animation of an exercise without a figure", () => {
		expect(findExercisePicture(OWN_EXERCISE, animation)).toEqual({
			kind: "animation",
			animation,
		});
	});

	it("shows nothing when there is no picture at all", () => {
		expect(findExercisePicture(OWN_EXERCISE, null)).toBeUndefined();
	});

	it("shows nothing while the animation is still loading", () => {
		expect(findExercisePicture(OWN_EXERCISE, undefined)).toBeUndefined();
	});

	it("falls back to the stored animation even when there are photos", () => {
		expect(findExercisePicture(NAME_WITH_PHOTOS, animation)).toEqual({
			kind: "figure",
			figureName: NAME_WITH_PHOTOS,
			fallback: { kind: "animation", animation },
		});
	});

	it("shows the 3D figure first, keeping the flat picture as fallback", () => {
		expect(findExercisePicture("squat  (barbell)", null)).toEqual({
			kind: "figure",
			figureName: "Squat (Barbell)",
			fallback: {
				kind: "photos",
				paths: [
					"/exercise-photos/Barbell_Squat/0.jpg",
					"/exercise-photos/Barbell_Squat/1.jpg",
				],
			},
		});
		expect(findExercisePicture("Inverted Row", animation)).toMatchObject({
			kind: "figure",
			fallback: { kind: "animation" },
		});
	});

	it("does not wait for the stored animation to show a figure", () => {
		expect(findExercisePicture("Inverted Row", undefined)).toEqual({
			kind: "figure",
			figureName: "Inverted Row",
			fallback: undefined,
		});
	});
});
