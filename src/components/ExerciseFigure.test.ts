import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExercisePicture } from "../lib/exercisePicture";
import { ExercisePictureView } from "./ExercisePictureView";

const FIGURE: ExercisePicture = {
	kind: "figure",
	figureName: "Inverted Row",
	fallback: { kind: "photos", paths: ["/a-0.jpg", "/a-1.jpg"] },
};

function renderFigure(prefersReducedMotion: boolean) {
	vi.stubGlobal("window", {
		matchMedia: () => ({ matches: prefersReducedMotion }),
	});
	return renderToStaticMarkup(
		createElement(ExercisePictureView, {
			picture: FIGURE,
			exerciseName: "inverted row",
		}),
	);
}

describe("ExerciseFigure", () => {
	afterEach(() => vi.unstubAllGlobals());

	it("shows the figure's controls, not the fallback, while it loads", () => {
		const html = renderFigure(false);
		expect(html).toContain('aria-label="inverted row animation"');
		expect(html).toContain("Loading");
		for (const label of ["Pause", "0.5×", "Muscles", "Front", "Side", "Back"])
			expect(html).toContain(label);
		expect(html).not.toContain("<img");
	});

	it("starts paused when the phone asks for less motion", () => {
		expect(renderFigure(true)).toContain("Play");
	});
});
