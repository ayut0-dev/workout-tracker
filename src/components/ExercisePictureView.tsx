import type { ExercisePicture } from "../lib/exercisePicture";
import { ExerciseFigure } from "./ExerciseFigure";
import { ExercisePictogram } from "./ExercisePictogram";

/** Draws an exercise's 3D figure or pictogram, whichever `useExercisePicture` found. */
export function ExercisePictureView({
	picture,
	exerciseName,
}: {
	picture: ExercisePicture;
	exerciseName: string;
}) {
	if (picture.kind === "animation")
		return (
			<ExercisePictogram
				animation={picture.animation}
				exerciseName={exerciseName}
			/>
		);
	return (
		<ExerciseFigure
			key={picture.figureName}
			figureName={picture.figureName}
			exerciseName={exerciseName}
			fallback={
				picture.fallback && (
					<ExercisePictogram
						animation={picture.fallback.animation}
						exerciseName={exerciseName}
					/>
				)
			}
		/>
	);
}
