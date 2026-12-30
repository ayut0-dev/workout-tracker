import { useEffect, useId, useRef } from "react";
import type { WeightUnit } from "../../db/types";
import {
	describeSetCount,
	type FinishedWorkoutSummary,
} from "../../lib/finishedWorkout";
import { formatDuration } from "../../lib/history";
import { formatVolume } from "../../lib/progress";

type FinishedWorkoutDialogProps = {
	summary: FinishedWorkoutSummary;
	weightUnit: WeightUnit;
	onClose: () => void;
};

/** Pops up over the Workout tab once a workout is finished: totals, then each exercise's sets. */
export function FinishedWorkoutDialog({
	summary,
	weightUnit,
	onClose,
}: FinishedWorkoutDialogProps) {
	const titleId = useId();
	const dialogRef = useRef<HTMLDialogElement>(null);

	// Only showModal() makes the page behind inert; the `open` attribute does not.
	useEffect(() => {
		const dialog = dialogRef.current;
		if (dialog && !dialog.open) dialog.showModal();
	}, []);

	return (
		<dialog
			ref={dialogRef}
			className="finished"
			aria-labelledby={titleId}
			onClose={onClose}
		>
			<header className="head">
				<p className="eyebrow">Workout finished</p>
				<h2 id={titleId} className="finished-title">
					{summary.name}
				</h2>
				<p className="history-stats finished-stats">
					{summary.durationMs !== undefined && (
						<span>
							<span className="visually-hidden">Duration </span>
							{formatDuration(summary.durationMs)}
						</span>
					)}
					<span>{describeSetCount(summary.completeSetCount)}</span>
					<span>
						<span className="visually-hidden">Volume </span>
						{formatVolume(summary.volumeKg, weightUnit)}
					</span>
				</p>
			</header>
			{summary.exercises.length === 0 ? (
				<p className="lead">No exercises</p>
			) : (
				<ul className="finished-exercises">
					{summary.exercises.map((exercise) => (
						<li key={exercise.workoutExerciseId}>
							<span className="finished-exercise-head">
								<strong>{exercise.name}</strong>
								<span className="finished-count">{exercise.setsText}</span>
							</span>
							{exercise.completeSets.length > 0 && (
								<ol className="finished-sets">
									{exercise.completeSets.map((set) => (
										<li key={set.id}>{set.text}</li>
									))}
								</ol>
							)}
						</li>
					))}
				</ul>
			)}
			<form method="dialog">
				<button type="submit" className="primary">
					Done
				</button>
			</form>
		</dialog>
	);
}
