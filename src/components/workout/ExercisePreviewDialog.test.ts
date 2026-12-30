import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Exercise } from "../../db/types";
import { ExercisePreviewDialog } from "./ExercisePreviewDialog";

function renderPreview(fields: Partial<Exercise>): string {
	vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
	try {
		return renderToStaticMarkup(
			createElement(ExercisePreviewDialog, {
				exercise: { id: "e1", name: "My lift", nameKey: "my lift", ...fields },
				onConfirm: () => {},
				onClose: () => {},
			}),
		);
	} finally {
		vi.unstubAllGlobals();
	}
}

const EMPTY_TEXT = "No picture or instructions yet.";

describe("ExercisePreviewDialog", () => {
	it("names the exercise and offers to add it or cancel", () => {
		const html = renderPreview({});
		expect(html).toContain("My lift</h2>");
		expect(html).toContain("Add</button>");
		expect(html).toContain("Cancel</button>");
	});

	it("shows the instructions without a tap to open them", () => {
		const html = renderPreview({
			instructions: "Brace first.",
			instructionsUrl: "https://example.test/lift",
		});
		expect(html).toContain("Brace first.");
		expect(html).toContain('href="https://example.test/lift"');
		expect(html).not.toContain(EMPTY_TEXT);
	});

	it("shows the 3D figure of an exercise that has one", () => {
		const html = renderPreview({ name: "Bench Press (Barbell)" });
		expect(html).toContain("Bench Press (Barbell) animation");
		expect(html).not.toContain(EMPTY_TEXT);
	});

	it("says so when there is nothing to show, and leaves out an unsafe link", () => {
		const html = renderPreview({ instructionsUrl: "javascript:alert(1)" });
		expect(html).toContain(EMPTY_TEXT);
		expect(html).not.toContain("javascript:");
	});
});
