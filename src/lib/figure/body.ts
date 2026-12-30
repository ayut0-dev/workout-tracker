/**
 * Reads the body file (`src/assets/figure-body.bin`, gzip), written by
 * `scripts/build-figure-body.mjs`: vertex positions, four bones per vertex
 * with their weights, the two strongest muscles per vertex, and triangles.
 */

/** Positions are stored as whole numbers of 1/16000 m. */
const POSITION_SCALE = 16000;
const HEADER_BYTES = 8;

export interface FigureBody {
	/** x, y, z per vertex, in metres. */
	positions: Float32Array;
	/** Four bone indexes per vertex, into the order of `buildRestBones`. */
	boneIndexes: Uint8Array;
	/** Four weights per vertex, adding up to 255. */
	boneWeights: Uint8Array;
	/** Per vertex: muscle, amount, muscle, amount. Muscles index `FIGURE_MUSCLES`. */
	muscles: Uint8Array;
	triangles: Uint16Array;
}

async function unzip(file: ArrayBuffer): Promise<ArrayBuffer> {
	const stream = new Blob([file])
		.stream()
		.pipeThrough(new DecompressionStream("gzip"));
	return new Response(stream).arrayBuffer();
}

export async function decodeFigureBody(file: ArrayBuffer): Promise<FigureBody> {
	const bytes = await unzip(file);
	const header = new DataView(bytes);
	const vertexCount = header.getUint32(0, true);
	const indexCount = header.getUint32(4, true);
	const data = new Uint8Array(bytes, HEADER_BYTES);
	let offset = 0;
	const readBytes = (length: number) => {
		const part = data.subarray(offset, offset + length);
		if (part.length !== length) throw new Error("The figure file is cut short");
		offset += length;
		return part;
	};
	/** Undoes the differences between neighbours; wraps at 16 bits. */
	const readDeltas = (length: number) => {
		const low = readBytes(length);
		const high = readBytes(length);
		const values = new Uint16Array(length);
		let value = 0;
		for (let i = 0; i < length; i++) {
			value += (low[i] ?? 0) | ((high[i] ?? 0) << 8);
			values[i] = value;
		}
		return values;
	};
	/** Four values per vertex, stored one column after another. */
	const readColumns = () => {
		const values = new Uint8Array(vertexCount * 4);
		for (let column = 0; column < 4; column++) {
			const part = readBytes(vertexCount);
			for (let i = 0; i < vertexCount; i++)
				values[i * 4 + column] = part[i] ?? 0;
		}
		return values;
	};

	const positions = new Float32Array(vertexCount * 3);
	for (let axis = 0; axis < 3; axis++) {
		const signed = new Int16Array(readDeltas(vertexCount).buffer);
		for (let i = 0; i < vertexCount; i++)
			positions[i * 3 + axis] = (signed[i] ?? 0) / POSITION_SCALE;
	}
	return {
		positions,
		boneIndexes: readColumns(),
		boneWeights: readColumns(),
		muscles: readColumns(),
		triangles: readDeltas(indexCount),
	};
}
