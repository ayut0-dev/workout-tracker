import { useEffect, useId, useRef } from "react";
import type { Exercise } from "../../db/types";
import { useExercisePicture } from "../../hooks/useExercisePicture";
import { getInstructionsToShow } from "../../lib/instructions";
import { InstructionsPanel } from "./InstructionsRow";

type ExercisePreviewDialogProps = {
	exercise: Exercise;
	/** Adds the exercise. */
	onConfirm: () => void;
	/** Closed without adding it. */
	onClose: () => void;
};

/**
 * Pops up over the exercise picker once an exercise is tapped: its figure or
 * animation and its instructions, to check before adding it.
 */
export function ExercisePreviewDialog({
	exercise,
	onConfirm,
	onClose,
}: ExercisePreviewDialogProps) {
	const id = useId();
	const dialogRef = useRef<HTMLDialogElement>(null);
	const picture = useExercisePicture(exercise.id, exercise.name);
	const shown = getInstructionsToShow(exercise);

	// Only showModal() makes the page behind inert; the `open` attribute does not.
	useEffect(() => {
		const dialog = dialogRef.current;
		if (dialog && !dialog.open) dialog.showModal();
	}, []);

	return (
		<dialog
			ref={dialogRef}
			className="exercise-preview"
			aria-labelledby={`${id}-title`}
			onClose={onClose}
		>
			<h2 id={`${id}-title`} className="exercise-preview-title">
				{exercise.name}
			</h2>
			<div className="exercise-preview-body">
				{shown === undefined && picture === undefined ? (
					<p className="empty">No picture or instructions yet.</p>
				) : (
					<InstructionsPanel
						id={`${id}-instructions`}
						open
						text={shown?.text}
						url={shown?.url}
						exerciseName={exercise.name}
						picture={picture}
					/>
				)}
			</div>
			<form method="dialog" className="exercise-preview-actions">
				<button type="submit" className="secondary">
					Cancel
				</button>
				<button type="button" className="primary" onClick={onConfirm}>
					Add
				</button>
			</form>
		</dialog>
	);
}
