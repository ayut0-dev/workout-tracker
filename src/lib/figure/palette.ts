/** Colours of the 3D stage. The background is the page's own. */
export interface FigurePalette {
	skin: string;
	shorts: string;
	shoes: string;
	primaryMuscle: string;
	secondaryMuscle: string;
	steel: string;
	iron: string;
	pad: string;
	foam: string;
	wall: string;
	sky: string;
	ground: string;
	shadow: number;
}

export const LIGHT_PALETTE: FigurePalette = {
	skin: "#d9d3cb",
	shorts: "#59616e",
	shoes: "#3a414c",
	primaryMuscle: "#e4572e",
	secondaryMuscle: "#f2b179",
	steel: "#aab2bd",
	iron: "#39414d",
	pad: "#5b6573",
	foam: "#3f7fd6",
	wall: "#c9ced6",
	sky: "#ffffff",
	ground: "#b9bec8",
	shadow: 0.2,
};

export const DARK_PALETTE: FigurePalette = {
	skin: "#cfc9c1",
	shorts: "#4d5a6b",
	shoes: "#8a95a5",
	primaryMuscle: "#ee5a2c",
	secondaryMuscle: "#f0a868",
	steel: "#c3cad4",
	iron: "#66727f",
	pad: "#3f4c5b",
	foam: "#5f8df0",
	wall: "#4a5563",
	sky: "#dfe8f5",
	ground: "#5c6675",
	shadow: 0.5,
};
