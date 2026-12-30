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
const NAME_WITH_PHOTOS = "Deadlift (Barbell)";

describe("findExercisePicture", () => {
	it("shows the stored animation even when there are photos", () => {
		expect(findExercisePicture(NAME_WITH_PHOTOS, animation)).toEqual({
			kind: "animation",
			animation,
		});
	});

	it("shows the photos when there is no animation", () => {
		expect(findExercisePicture(NAME_WITH_PHOTOS, null)).toEqual({
			kind: "photos",
			paths: [
				"/exercise-photos/Barbell_Deadlift/0.jpg",
				"/exercise-photos/Barbell_Deadlift/1.jpg",
			],
		});
	});

	it("shows nothing when there is neither", () => {
		expect(findExercisePicture("Wall Slide", null)).toBeUndefined();
	});

	it("shows nothing while the animation is still loading", () => {
		expect(findExercisePicture(NAME_WITH_PHOTOS, undefined)).toBeUndefined();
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
