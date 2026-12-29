import { useState } from "react";
import { buildVideoEmbedUrl } from "../../lib/video";

type ExerciseVideoProps = { videoId: string; exerciseName: string };

/**
 * An exercise's YouTube video (ADR-0028): a button until it is tapped, then the
 * player. Nothing is requested from YouTube before the tap.
 */
export function ExerciseVideo(props: ExerciseVideoProps) {
	const [playing, setPlaying] = useState(false);
	if (playing) return <VideoPlayer {...props} />;
	return (
		<button
			type="button"
			className="secondary"
			aria-label={`Watch video: ${props.exerciseName}`}
			onClick={() => setPlaying(true)}
		>
			<span aria-hidden="true">▶</span> Watch video
		</button>
	);
}

/** The player itself. YouTube refuses to play without a referrer; it gets the origin only. */
export function VideoPlayer({ videoId, exerciseName }: ExerciseVideoProps) {
	return (
		<iframe
			className="exercise-video"
			src={buildVideoEmbedUrl(videoId)}
			title={`${exerciseName} video`}
			allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
			referrerPolicy="strict-origin-when-cross-origin"
		/>
	);
}
