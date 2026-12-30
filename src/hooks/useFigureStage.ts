import {
	type RefObject,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { DARK_PALETTE, LIGHT_PALETTE } from "../lib/figure/palette";
import type { FigureStage } from "../lib/figure/stage";
import { advanceElapsed } from "../lib/pictogram";

/** Longest step between two frames, so a paused tab does not skip ahead. */
const MAX_FRAME_MS = 100;

export interface FigureView {
	yaw: number;
	pitch: number;
}

/**
 * Runs a 3D figure inside `holderRef`: loads the 3D code on demand, plays the
 * rep, follows drags, size and theme, and frees the graphics on unmount.
 * Draws only while on screen and something changes.
 */
export function useFigureStage({
	figureName,
	playing,
	speed,
	musclesShown,
}: {
	figureName: string;
	playing: boolean;
	speed: number;
	musclesShown: boolean;
}): {
	holderRef: RefObject<HTMLDivElement | null>;
	status: "loading" | "ready" | "failed";
	turnTo: (view: FigureView) => void;
} {
	const holderRef = useRef<HTMLDivElement>(null);
	const stageRef = useRef<FigureStage>(null);
	const needsDrawRef = useRef(true);
	const settingsRef = useRef({ playing, speed, musclesShown });
	const [status, setStatus] = useState<"loading" | "ready" | "failed">(
		"loading",
	);

	useEffect(() => {
		settingsRef.current = { playing, speed, musclesShown };
		stageRef.current?.setMusclesShown(musclesShown);
		needsDrawRef.current = true;
	}, [playing, speed, musclesShown]);

	useEffect(() => {
		const holder = holderRef.current;
		if (holder === null) return;
		setStatus("loading");
		// A canvas whose graphics were freed cannot be used again, so each run makes its own.
		const canvas = document.createElement("canvas");
		holder.append(canvas);
		const cleanups = [() => canvas.remove()];
		let isStopped = false;

		const start = async () => {
			const { createFigureStage } = await import("../lib/figure/stage");
			if (isStopped) return;
			const stage = await createFigureStage(canvas, figureName);
			if (isStopped) {
				stage.dispose();
				return;
			}
			stageRef.current = stage;
			cleanups.push(() => {
				stageRef.current = null;
				stage.dispose();
			});
			stage.setMusclesShown(settingsRef.current.musclesShown);
			cleanups.push(
				followTheme(stage, needsDrawRef),
				followSize(stage, canvas, needsDrawRef),
				followDrag(stage, canvas, needsDrawRef),
				playFrames(stage, canvas, needsDrawRef, settingsRef),
			);
			setStatus("ready");
		};
		start().catch((error: unknown) => {
			if (isStopped) return;
			console.warn("The 3D figure could not start", error);
			setStatus("failed");
		});
		return () => {
			isStopped = true;
			for (const cleanup of cleanups.reverse()) cleanup();
		};
	}, [figureName]);

	const turnTo = useCallback((view: FigureView) => {
		stageRef.current?.turnTo(view);
		needsDrawRef.current = true;
	}, []);
	return { holderRef, status, turnTo };
}

type NeedsDraw = { current: boolean };

function followTheme(stage: FigureStage, needsDraw: NeedsDraw): () => void {
	const dark = window.matchMedia("(prefers-color-scheme: dark)");
	const applyTheme = () => {
		stage.setPalette(dark.matches ? DARK_PALETTE : LIGHT_PALETTE);
		needsDraw.current = true;
	};
	applyTheme();
	dark.addEventListener("change", applyTheme);
	return () => dark.removeEventListener("change", applyTheme);
}

function followSize(
	stage: FigureStage,
	canvas: HTMLCanvasElement,
	needsDraw: NeedsDraw,
): () => void {
	const applySize = () => {
		stage.setSize(
			canvas.clientWidth,
			canvas.clientHeight,
			window.devicePixelRatio,
		);
		needsDraw.current = true;
	};
	applySize();
	const observer = new ResizeObserver(applySize);
	observer.observe(canvas);
	return () => observer.disconnect();
}

function followDrag(
	stage: FigureStage,
	canvas: HTMLCanvasElement,
	needsDraw: NeedsDraw,
): () => void {
	let last: { id: number; x: number; y: number } | null = null;
	const handleDown = (event: PointerEvent) => {
		if (last !== null) return;
		last = { id: event.pointerId, x: event.clientX, y: event.clientY };
		canvas.setPointerCapture(event.pointerId);
	};
	const handleMove = (event: PointerEvent) => {
		if (last?.id !== event.pointerId) return;
		stage.drag(event.clientX - last.x, event.clientY - last.y);
		last = { id: event.pointerId, x: event.clientX, y: event.clientY };
		needsDraw.current = true;
	};
	const handleEnd = (event: PointerEvent) => {
		if (last?.id === event.pointerId) last = null;
	};
	// The canvas goes away with its listeners; only the drag needs ending.
	canvas.addEventListener("pointerdown", handleDown);
	canvas.addEventListener("pointermove", handleMove);
	canvas.addEventListener("pointerup", handleEnd);
	canvas.addEventListener("pointercancel", handleEnd);
	return () => {
		last = null;
	};
}

function playFrames(
	stage: FigureStage,
	canvas: HTMLCanvasElement,
	needsDraw: NeedsDraw,
	settings: { current: { playing: boolean; speed: number } },
): () => void {
	let isOnScreen = true;
	const observer = new IntersectionObserver((entries) => {
		isOnScreen = entries.at(-1)?.isIntersecting ?? true;
	});
	observer.observe(canvas);
	// The browser clears a lost canvas; draw again once its graphics are back.
	const handleRestored = () => {
		needsDraw.current = true;
	};
	canvas.addEventListener("webglcontextrestored", handleRestored);

	const jumps = window.matchMedia("(prefers-reduced-motion: reduce)");
	let elapsedMs = 0;
	let lastMs: number | null = null;
	let isTurning = false;
	let frame = requestAnimationFrame(function tick(now) {
		frame = requestAnimationFrame(tick);
		const deltaMs = lastMs === null ? 0 : Math.min(now - lastMs, MAX_FRAME_MS);
		lastMs = now;
		const { playing } = settings.current;
		if (!isOnScreen || !(playing || isTurning || needsDraw.current)) return;
		elapsedMs = advanceElapsed(elapsedMs, deltaMs, settings.current);
		needsDraw.current = false;
		isTurning = stage.draw(
			elapsedMs / 1000,
			jumps.matches ? Number.POSITIVE_INFINITY : deltaMs / 1000,
		);
	});
	return () => {
		cancelAnimationFrame(frame);
		observer.disconnect();
	};
}
