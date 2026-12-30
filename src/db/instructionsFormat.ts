import { readExerciseInfo } from "./animationFormat";
import {
	INSTRUCTIONS_FILE_KEYS,
	INSTRUCTIONS_FORMAT,
	INSTRUCTIONS_FORMAT_VERSION,
	INSTRUCTIONS_LIMITS,
} from "./constants";
import { normalizeExerciseName, tidyExerciseName } from "./index";
import { MAX_INSTRUCTIONS_LENGTH, tidyInstructions } from "./instructions";
import {
	addProblem,
	capProblems,
	checkLength,
	checkUnknownKeys,
	isObject,
	isText,
	joinIndexPath,
	joinPath,
	readNonEmptyList,
	readObject,
} from "./programFormat";
import type { InstructionsEntry, InstructionsParseResult } from "./types";

/**
 * Reading an instructions file (ADR-0024): how-to text, and optionally a
 * link, muscles and other attributes (ADR-0031), for exercises by name.
 * Pure: writes nothing. Like a program file, every problem is reported with
 * its JSON path. The text and link follow the same rules as the library form
 * (`./instructions`).
 */

/** The names seen so far, by normalized name, with where each was given. */
type SeenNames = Map<string, { name: string; path: string }>;

function readName(
	problems: string[],
	path: string,
	value: unknown,
	seen: SeenNames,
): string | undefined {
	if (!isText(value)) {
		addProblem(problems, path, "must be a non-empty exercise name.");
		return undefined;
	}
	const name = tidyExerciseName(value);
	checkLength(problems, path, name, INSTRUCTIONS_LIMITS.maxNameLength);
	const key = normalizeExerciseName(name);
	const first = seen.get(key);
	if (first) {
		addProblem(
			problems,
			path,
			`"${name}" matches "${first.name}" at ${first.path}; names are compared ignoring case and spacing.`,
		);
	} else {
		seen.set(key, { name, path });
	}
	return name;
}

function readText(
	problems: string[],
	path: string,
	value: unknown,
): string | undefined {
	const text = typeof value === "string" ? tidyInstructions(value) : undefined;
	if (text === undefined) {
		addProblem(problems, path, "must be non-empty text.");
		return undefined;
	}
	checkLength(problems, path, text, MAX_INSTRUCTIONS_LENGTH);
	return text;
}

function readEntry(
	problems: string[],
	path: string,
	value: unknown,
	seen: SeenNames,
): InstructionsEntry | undefined {
	const raw = readObject(problems, path, value);
	if (!raw) return undefined;
	const exercise = readName(
		problems,
		joinPath(path, "exercise"),
		raw.exercise,
		seen,
	);
	const text = readText(
		problems,
		joinPath(path, "instructions"),
		raw.instructions,
	);
	const { exercise: _name, instructions: _text, ...rest } = raw;
	const info = readExerciseInfo(problems, path, rest);
	if (exercise === undefined || text === undefined) return undefined;
	return { exercise, info: { ...info, instructions: text } };
}

function checkEnvelope(file: Record<string, unknown>, problems: string[]) {
	if (file.format !== INSTRUCTIONS_FORMAT) {
		addProblem(problems, "format", `must be "${INSTRUCTIONS_FORMAT}".`);
		return false;
	}
	if (file.formatVersion !== INSTRUCTIONS_FORMAT_VERSION) {
		addProblem(
			problems,
			"formatVersion",
			`must be ${INSTRUCTIONS_FORMAT_VERSION}, the version this app reads.`,
		);
		return false;
	}
	return true;
}

/** Parses and checks an instructions file's text; lists every problem found. */
export function parseInstructionsFile(text: string): InstructionsParseResult {
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch (error) {
		const detail = error instanceof Error ? ` (${error.message})` : "";
		return { ok: false, errors: [`The file is not valid JSON${detail}.`] };
	}
	if (!isObject(parsed)) {
		return {
			ok: false,
			errors: ["The file must hold one JSON object, the instructions."],
		};
	}
	const problems: string[] = [];
	if (!checkEnvelope(parsed, problems)) {
		return { ok: false, errors: capProblems(problems) };
	}
	checkUnknownKeys(problems, "", parsed, INSTRUCTIONS_FILE_KEYS);
	const list = readNonEmptyList(
		problems,
		"exercises",
		parsed.exercises,
		INSTRUCTIONS_LIMITS.maxExercises,
	);
	const entries: InstructionsEntry[] = [];
	const seen: SeenNames = new Map();
	list?.forEach((item, i) => {
		const entry = readEntry(
			problems,
			joinIndexPath("exercises", i),
			item,
			seen,
		);
		if (entry) entries.push(entry);
	});
	if (problems.length > 0) return { ok: false, errors: capProblems(problems) };
	return { ok: true, entries };
}
