import { type ReactNode, useState } from "react";
import { type FigureView, useFigureStage } from "../hooks/useFigureStage";
import { checkPrefersReducedMotion } from "../lib/motion";

const SPEEDS = [0.5, 1] as const;
const VIEWS: readonly { label: string; view: FigureView }[] = [
	{ label: "Front", view: { yaw: 0, pitch: 6 } },
	{ label: "Side", view: { yaw: 90, pitch: 6 } },
	{ label: "Back", view: { yaw: 180, pitch: 10 } },
];

/**
 * The exercise as a 3D figure (ADR-0030): drag to turn it, with play/pause,
 * speed, muscle highlight and camera controls. Shows `fallback` when the phone
 * cannot draw it.
 */
export function ExerciseFigure({
	figureName,
	exerciseName,
	fallback,
}: {
	figureName: string;
	exerciseName: string;
	fallback: ReactNode;
}) {
	const [playing, setPlaying] = useState(() => !checkPrefersReducedMotion());
	const [speed, setSpeed] = useState<number>(1);
	const [musclesShown, setMusclesShown] = useState(true);
	const { holderRef, status, turnTo } = useFigureStage({
		figureName,
		playing,
		speed,
		musclesShown,
	});
	if (status === "failed")
		return fallback ?? <p className="empty">The 3D figure could not load.</p>;

	return (
		<div className="pictogram-view">
			<div
				className="figure-stage"
				ref={holderRef}
				role="img"
				aria-label={`${exerciseName} animation`}
				aria-busy={status === "loading"}
			>
				{status === "loading" && <p className="figure-loading">Loading…</p>}
			</div>
			<div className="pictogram-controls">
				<ChipButton
					label={playing ? "Pause" : "Play"}
					pressed={playing}
					onClick={() => setPlaying(!playing)}
				/>
				{SPEEDS.map((s) => (
					<ChipButton
						key={s}
						label={`${s}×`}
						pressed={speed === s}
						onClick={() => setSpeed(s)}
					/>
				))}
				<ChipButton
					label="Muscles"
					pressed={musclesShown}
					onClick={() => setMusclesShown(!musclesShown)}
				/>
			</div>
			<div className="pictogram-controls">
				{VIEWS.map(({ label, view }) => (
					<button
						key={label}
						type="button"
						className="chip"
						onClick={() => turnTo(view)}
					>
						{label}
					</button>
				))}
			</div>
		</div>
	);
}

function ChipButton({
	label,
	pressed,
	onClick,
}: {
	label: string;
	pressed: boolean;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			className={pressed ? "chip on" : "chip"}
			aria-pressed={pressed}
			onClick={onClick}
		>
			{label}
		</button>
	);
}
