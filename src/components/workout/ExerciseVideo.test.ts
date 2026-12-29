import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VideoPlayer } from "./ExerciseVideo";

describe("VideoPlayer", () => {
	it("frames the video, named after the exercise, sending only the app's origin", () => {
		const html = renderToStaticMarkup(
			createElement(VideoPlayer, {
				videoId: "-rsIS-wl-ig",
				exerciseName: "Couch Stretch",
			}),
		);
		expect(html).toContain(
			'src="https://www.youtube-nocookie.com/embed/-rsIS-wl-ig?',
		);
		expect(html).toContain('title="Couch Stretch video"');
		expect(html).toMatch(/referrerPolicy="strict-origin-when-cross-origin"/i);
	});
});
