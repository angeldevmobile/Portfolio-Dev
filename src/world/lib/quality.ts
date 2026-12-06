/*
 * Picks a render quality once, on load. Phones and weak machines get fewer
 * terrain segments, fewer stars and a lower pixel ratio.
 */

export interface Quality {
	tier: "high" | "low";
	dpr: [number, number];
	antialias: boolean;
	terrainSegments: number;
	stars: number;
	grass: number;
	fireflies: number;
	barrierParticles: number;
	/** Data fish in the lake */
	fish: number;
	/** Every robot; false leaves out the ones marked extra */
	npcExtras: boolean;
	/** Touch device: show the joystick and jump button */
	touch: boolean;
}

const HIGH: Omit<Quality, "touch"> = { tier: "high", dpr: [1, 2], antialias: true, terrainSegments: 170, stars: 5000, grass: 60000, fireflies: 260, barrierParticles: 1400, fish: 48, npcExtras: true };
const LOW: Omit<Quality, "touch"> = { tier: "low", dpr: [1, 1.5], antialias: false, terrainSegments: 110, stars: 1800, grass: 22000, fireflies: 120, barrierParticles: 500, fish: 24, npcExtras: false };

let detected: Quality | null = null;

/** Decided once per page load (renders can repeat; the answer shouldn't change) */
export const detectQuality = (): Quality => {
	if (detected) return detected;
	if (typeof window === "undefined") return { ...HIGH, touch: false };
	const coarse = !!window.matchMedia?.("(pointer: coarse)").matches;
	const small = window.innerWidth < 768;
	const fewCores = (navigator.hardwareConcurrency ?? 8) <= 4;
	detected = { ...(coarse || small || fewCores ? LOW : HIGH), touch: coarse };
	return detected;
};

let webgl: boolean | null = null;

/**
 * Probed once per page load: every probe creates a WebGL context, and
 * browsers drop the oldest ones (the world's own) past about 16.
 */
export const hasWebGL = () => {
	if (webgl !== null) return webgl;
	try {
		const canvas = document.createElement("canvas");
		const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
		webgl = !!gl;
		// Release the probe's context straight away
		(gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext();
	} catch {
		webgl = false;
	}
	return webgl;
};
