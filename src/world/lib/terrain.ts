import { createNoise2D } from "simplex-noise";
import { PATH_END_Z, PATH_START_Z, zones } from "../zones";
import { pathX } from "./pathLine";
import { trailMask } from "./trails";
import { lakeShape } from "./lake";
import { pitchShape } from "./pitch";
import { trackShape } from "./track";
import { lookoutShape } from "./lookout";

export { pathX };

/*
 * Pure height field for the whole world. The terrain mesh samples it, and
 * the physics collider (phase 3) samples the very same function, so what
 * you see is exactly what you walk on.
 */

export const WORLD_SIZE = 680;
export const HALF = WORLD_SIZE / 2;
const SEED = 20261206;

/** Small seeded PRNG so the range looks the same on every visit */
export const mulberry32 = (seed: number) => () => {
	seed |= 0;
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const noise = createNoise2D(mulberry32(SEED));

export const smoothstep = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** Fractal noise in roughly [-1, 1] */
const fbm = (x: number, z: number, octaves: number) => {
	let sum = 0;
	let amp = 0.5;
	let freq = 1;
	for (let i = 0; i < octaves; i++) {
		sum += noise(x * freq, z * freq) * amp;
		freq *= 2;
		amp *= 0.5;
	}
	return sum;
};

/** Ridged noise in [0, 1]: sharp crests, the look of a mountain range */
const ridged = (x: number, z: number, octaves: number) => {
	let sum = 0;
	let amp = 0.5;
	let freq = 1;
	let weight = 1;
	for (let i = 0; i < octaves; i++) {
		let n = 1 - Math.abs(noise(x * freq + 31.7, z * freq - 12.3));
		n *= n * weight;
		weight = Math.min(1, n * 1.6);
		sum += n * amp;
		freq *= 2.1;
		amp *= 0.5;
	}
	return sum;
};

/** 1 inside the path's z range, fading out at both ends */
const pathPresence = (z: number) =>
	smoothstep(PATH_END_Z - 14, PATH_END_Z + 4, z) * (1 - smoothstep(PATH_START_Z - 4, PATH_START_Z + 14, z));

/** 0 on the path, 1 far from it */
export const valleyMask = (x: number, z: number) => {
	const d = Math.abs(x - pathX(z));
	return 1 - pathPresence(z) * (1 - smoothstep(9, 52, d));
};

/** Precomputed peak centres in world space */
export const zonePeaks = zones.map((zone) => ({
	...zone,
	x: pathX(zone.z) + zone.side * zone.offset,
}));

export const heightAt = (x: number, z: number) => {
	const valley = valleyMask(x, z);
	// Trails cut passes through the range and open clearings at their ends
	const trail = trailMask(x, z);

	// Gentle floor everywhere, so the path isn't a flat sheet
	const floor = fbm(x * 0.03, z * 0.03, 3) * 1.4;
	let h = floor;

	// The background range: ridged crests, kept off the path
	h += Math.pow(ridged(x * 0.0062, z * 0.0062, 4), 1.25) * 40 * valley * trail;

	// Zone mountains
	for (const p of zonePeaks) {
		const r = Math.hypot(x - p.x, z - p.z) / p.radius;
		if (r >= 1.6) continue;
		const cone = Math.pow(Math.max(0, 1 - r / 1.6), 1.8);
		const crag = 0.86 + 0.14 * ridged(x * 0.03, z * 0.03, 2);
		h += p.height * cone * crag * (p.side === 0 ? 1 : valley * trail);
	}

	// A wall of mountains at the edge of the world
	const edge = Math.max(Math.abs(x), Math.abs(z)) / HALF;
	h += smoothstep(0.78, 1, edge) * 75 * (0.7 + 0.3 * ridged(x * 0.015, z * 0.015, 2));

	// The data lake's basin, in the clearing at the end of the east trail
	// …the football pitch, levelled beside the west trail, and the rover track east of the town
	// …and the lookout hill closing the head of the valley
	return trackShape(x, z, pitchShape(x, z, lakeShape(x, z, lookoutShape(x, z, h, floor))));
};

/** Where the explorer starts: the south end of the path */
export const SPAWN = { x: pathX(PATH_START_Z - 15), z: PATH_START_Z - 15 };
