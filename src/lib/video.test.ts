import { describe, expect, it } from "vitest";
import { buildVideoEmbedUrl, getYouTubeVideoId } from "./video";

const ID = "-rsIS-wl_ig";

describe("getYouTubeVideoId", () => {
	it.each([
		`https://www.youtube.com/watch?v=${ID}`,
		`http://youtube.com/watch?v=${ID}`,
		`https://m.youtube.com/watch?app=desktop&v=${ID}&t=30s`,
		`https://youtu.be/${ID}?si=share`,
		`https://www.youtube.com/shorts/${ID}`,
		`https://www.youtube.com/embed/${ID}`,
		`https://www.youtube-nocookie.com/embed/${ID}`,
	])("reads the ID from %s", (url) => {
		expect(getYouTubeVideoId(url)).toBe(ID);
	});

	it.each([
		["another site", `https://example.test/watch?v=${ID}`],
		["a look-alike host", `https://youtube.com.example.test/watch?v=${ID}`],
		["a look-alike ending", `https://notyoutube.com/watch?v=${ID}`],
		[
			"a user name that looks like the host",
			`https://youtube.com@example.test/watch?v=${ID}`,
		],
		["another scheme", `javascript://youtube.com/watch?v=${ID}`],
		["an ID that is too short", "https://youtu.be/abc"],
		[
			"an ID with other characters",
			"https://www.youtube.com/watch?v=abc%2F..%2Fdefg",
		],
		["an ID that is too long", `https://youtu.be/${ID}x`],
		["a channel page", "https://www.youtube.com/@channel"],
		["a page that only carries v", `https://www.youtube.com/redirect?v=${ID}`],
		["the front page", "https://www.youtube.com/"],
		["text that is not a URL", "youtube"],
	])("finds no video in %s", (_, url) => {
		expect(getYouTubeVideoId(url)).toBeUndefined();
	});
});

describe("buildVideoEmbedUrl", () => {
	it("plays inline on YouTube's reduced-tracking host", () => {
		const url = new URL(buildVideoEmbedUrl(ID));
		expect(url.origin).toBe("https://www.youtube-nocookie.com");
		expect(url.pathname).toBe(`/embed/${ID}`);
		expect(url.searchParams.get("playsinline")).toBe("1");
	});
});
