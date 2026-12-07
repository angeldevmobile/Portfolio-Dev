import * as THREE from "three";

/*
 * Night: dark sky, blue-grey mountains and ONE bright accent (cyan) reserved
 * for everything AI. Day: the same valley under a clear sky — green floor,
 * grey rock, snow on the peaks. Things that change with the time of day are
 * listed in NIGHT/DAY and blended by `dayBlend`; the rest lives in PALETTE.
 */
export const PALETTE = {
	accent: "#22d3ee",

	/* Paved trail: lighter than the valley so it reads at night */
	pathStone: "#4e5a7c",
	pathGap: "#151b2c",

	/* Grass: dark roots to moonlit teal tips; a few tips glow (bioluminescent) */
	grassBase: "#060d1c",
	grassTip: "#2f7f8f",
	firefly: "#a5f3fc",

	moon: "#dfe7ff",
};

export interface TimeColors {
	skyZenith: string;
	skyHorizon: string;
	skyGlow: string;
	fog: string;
	fogDensity: number;
	terrainValley: string;
	terrainSlope: string;
	terrainHigh: string;
	terrainPeak: string;
	/** Snow on the high summits (flat-ish faces only; steep rock stays bare) */
	snow: string;
	light: string;
	lightIntensity: number;
	hemiSky: string;
	hemiGround: string;
	hemiIntensity: number;
	grassBase: string;
	grassTip: string;
	pathStone: string;
	pathGap: string;
	trailStone: string;
	trailGap: string;
	celestial: string;
}

export const NIGHT: TimeColors = {
	/* The sky shader used to skip the sRGB conversion: these reproduce that look */
	skyZenith: "#000002",
	skyHorizon: "#040310",
	skyGlow: "#30364f",
	fog: "#130e2b",
	fogDensity: 0.0036,
	terrainValley: "#1c2538",
	terrainSlope: "#33415c",
	terrainHigh: "#53648a",
	terrainPeak: "#b3c1dc",
	snow: "#c3d1ec",
	light: "#b4c4ff",
	lightIntensity: 2.8,
	hemiSky: "#4a5aa8",
	hemiGround: "#0a0c18",
	hemiIntensity: 1.2,
	grassBase: PALETTE.grassBase,
	grassTip: PALETTE.grassTip,
	pathStone: PALETTE.pathStone,
	pathGap: PALETTE.pathGap,
	/* Trails: loose gravel, darker and greyer than the paved path */
	trailStone: "#3a4560",
	trailGap: "#121726",
	celestial: PALETTE.moon,
};

export const DAY: TimeColors = {
	skyZenith: "#2f6fd0",
	skyHorizon: "#bfe0f7",
	skyGlow: "#fff4d6",
	fog: "#c4dcef",
	fogDensity: 0.0021,
	terrainValley: "#4d7a45",
	terrainSlope: "#6c8456",
	terrainHigh: "#8d8f88",
	terrainPeak: "#f1f4f8",
	snow: "#fbfdff",
	light: "#fff1d6",
	lightIntensity: 3.6,
	hemiSky: "#cfe6ff",
	hemiGround: "#6b7a52",
	/* Metallic surfaces have no environment to reflect: a strong sky fill keeps them from going black */
	hemiIntensity: 2.4,
	grassBase: "#24481f",
	grassTip: "#9ccf6a",
	pathStone: "#b9b1a2",
	pathGap: "#6a6458",
	trailStone: "#9a9180",
	trailGap: "#5b5446",
	celestial: "#fff6dc",
};

/** Same keys as NIGHT/DAY, pre-parsed, for blending every frame without allocations */
type ColorKey = { [K in keyof TimeColors]: TimeColors[K] extends string ? K : never }[keyof TimeColors];

const parse = (p: TimeColors) =>
	Object.fromEntries(
		(Object.keys(p) as (keyof TimeColors)[])
			.filter((k) => typeof p[k] === "string")
			.map((k) => [k, new THREE.Color(p[k] as string)]),
	) as Record<ColorKey, THREE.Color>;

const NIGHT_C = parse(NIGHT);
const DAY_C = parse(DAY);

/** Writes the blended colour for `key` into `out` (t: 0 night → 1 day) */
export const blendColor = (key: ColorKey, t: number, out: THREE.Color) => out.lerpColors(NIGHT_C[key], DAY_C[key], t);

export const blendNumber = (key: "fogDensity" | "lightIntensity" | "hemiIntensity", t: number) =>
	NIGHT[key] + (DAY[key] - NIGHT[key]) * t;
