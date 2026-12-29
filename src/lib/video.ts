const YOUTUBE_HOSTS: ReadonlySet<string> = new Set([
	"youtube.com",
	"www.youtube.com",
	"m.youtube.com",
	"www.youtube-nocookie.com",
]);
const YOUTUBE_SHORT_HOST = "youtu.be";
/** Pages that carry the video ID as the next part of the path. */
const VIDEO_PATHS: ReadonlySet<string> = new Set(["shorts", "embed"]);
const VIDEO_ID = /^[\w-]{11}$/;
/** YouTube's host that sets no tracking cookies until the video plays. */
const EMBED_ORIGIN = "https://www.youtube-nocookie.com";

/** The unchecked ID part of a YouTube address. */
function findIdPart(url: URL): string | null | undefined {
	const [first, second] = url.pathname.split("/").slice(1);
	if (url.hostname === YOUTUBE_SHORT_HOST) return first;
	if (!YOUTUBE_HOSTS.has(url.hostname)) return undefined;
	if (first === "watch") return url.searchParams.get("v");
	return first !== undefined && VIDEO_PATHS.has(first) ? second : undefined;
}

/**
 * The video ID in a YouTube link, or undefined for any other link (ADR-0028).
 * The host must match exactly and the ID must have YouTube's form, because
 * the ID decides what the app frames.
 */
export function getYouTubeVideoId(link: string): string | undefined {
	let url: URL;
	try {
		url = new URL(link);
	} catch {
		return undefined;
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
	const id = findIdPart(url);
	return id && VIDEO_ID.test(id) ? id : undefined;
}

/**
 * The player's address for a checked video ID. It asks to start at once, since
 * the lifter has just tapped, and to play inline rather than full screen on iOS.
 */
export function buildVideoEmbedUrl(videoId: string): string {
	return `${EMBED_ORIGIN}/embed/${videoId}?autoplay=1&playsinline=1&rel=0`;
}
