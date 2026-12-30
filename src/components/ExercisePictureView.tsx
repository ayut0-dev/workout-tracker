import type { ExercisePicture, FlatPicture } from "../lib/exercisePicture";
import { ExerciseFigure } from "./ExerciseFigure";
import { ExercisePhotos } from "./ExercisePhotos";
import { ExercisePictogram } from "./ExercisePictogram";

/** Draws an exercise's 3D figure, pictogram or photos, whichever `useExercisePicture` found. */
export function ExercisePictureView({
	picture,
	exerciseName,
}: {
	picture: ExercisePicture;
	exerciseName: string;
}) {
	if (picture.kind !== "figure")
		return <FlatPictureView picture={picture} exerciseName={exerciseName} />;
	return (
		<ExerciseFigure
			key={picture.figureName}
			figureName={picture.figureName}
			exerciseName={exerciseName}
			fallback={
				picture.fallback && (
					<FlatPictureView
						picture={picture.fallback}
						exerciseName={exerciseName}
					/>
				)
			}
		/>
	);
}

function FlatPictureView({
	picture,
	exerciseName,
}: {
	picture: FlatPicture;
	exerciseName: string;
}) {
	return picture.kind === "animation" ? (
		<ExercisePictogram
			animation={picture.animation}
			exerciseName={exerciseName}
		/>
	) : (
		<ExercisePhotos paths={picture.paths} exerciseName={exerciseName} />
	);
}
