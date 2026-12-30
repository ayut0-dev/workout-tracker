import { useId, useState } from "react";
import type { ExercisePicture } from "../../lib/exercisePicture";
import {
	getInstructionsToShow,
	getLinkLabel,
	type InstructionsToShow,
} from "../../lib/instructions";
import { getYouTubeVideoId } from "../../lib/video";
import { ExercisePictureView } from "../ExercisePictureView";
import { ExerciseVideo } from "./ExerciseVideo";

type PictureProps = {
	exerciseName: string;
	picture: ExercisePicture | undefined;
};

type InstructionsRowProps = PictureProps & {
	instructions: string | undefined;
	instructionsUrl: string | undefined;
};

/**
 * How an exercise is performed (ADR-0020), under its name while logging: its
 * 3D figure, animation or photos, then its instructions. Always collapsed when the card
 * appears, one tap opens or closes it. The text is plain text with its line
 * breaks kept; the link shows its host and opens in a new tab, and is left
 * out unless it is a safe http(s) link. A YouTube link can also be played in
 * the row (ADR-0028). Nothing at all when there is nothing to show.
 */
export function InstructionsRow({
	instructions,
	instructionsUrl,
	exerciseName,
	picture,
}: InstructionsRowProps) {
	const shown = getInstructionsToShow({ instructions, instructionsUrl });
	if (shown === undefined && picture === undefined) return null;
	return (
		<InstructionsToggle
			text={shown?.text}
			url={shown?.url}
			exerciseName={exerciseName}
			picture={picture}
		/>
	);
}

/** The collapsible row itself, starting closed. */
function InstructionsToggle(props: InstructionsToShow & PictureProps) {
	const [open, setOpen] = useState(false);
	const panelId = useId();
	return (
		<div className="instructions">
			<button
				type="button"
				className="instructions-toggle"
				aria-expanded={open}
				aria-controls={panelId}
				onClick={() => setOpen((wasOpen) => !wasOpen)}
			>
				<span aria-hidden="true">{open ? "▾" : "▸"}</span> Instructions
			</button>
			<InstructionsPanel id={panelId} open={open} {...props} />
		</div>
	);
}

/**
 * What the row opens. The picture and video exist only while open, so closed
 * cards run no animation loop and closing the row stops the video.
 */
export function InstructionsPanel({
	id,
	open,
	text,
	url,
	exerciseName,
	picture,
}: InstructionsToShow & PictureProps & { id: string; open: boolean }) {
	const videoId = url === undefined ? undefined : getYouTubeVideoId(url);
	return (
		<div id={id} className="instructions-body" hidden={!open}>
			{open && picture !== undefined && (
				<ExercisePictureView picture={picture} exerciseName={exerciseName} />
			)}
			{text !== undefined && <p className="instructions-text">{text}</p>}
			{open && videoId !== undefined && (
				<ExerciseVideo
					key={videoId}
					videoId={videoId}
					exerciseName={exerciseName}
				/>
			)}
			{url !== undefined && (
				<a href={url} target="_blank" rel="noopener noreferrer">
					{getLinkLabel(url)} <span aria-hidden="true">↗</span>
				</a>
			)}
		</div>
	);
}
