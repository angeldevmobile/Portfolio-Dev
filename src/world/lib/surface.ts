import { HALF, WORLD_SIZE, heightAt } from "./terrain";

/*
 * Height of the *rendered* terrain mesh (piecewise-linear triangles), not of
 * the smooth height field. Props placed with this sit exactly on the facets
 * instead of floating over or sinking into them.
 *
 * Mirrors THREE.PlaneGeometry rotated -90° on X: vertex (ix, iz) sits at
 * (ix·step − HALF, iz·step − HALF); each cell is split into (a,b,d) and (b,c,d).
 */
const cache = new Map<number, (x: number, z: number) => number>();

export const surfaceHeightFn = (segments: number) => {
	const hit = cache.get(segments);
	if (hit) return hit;

	const step = WORLD_SIZE / segments;
	const row = segments + 1;
	const heights = new Float32Array(row * row);
	for (let iz = 0; iz < row; iz++) {
		for (let ix = 0; ix < row; ix++) heights[iz * row + ix] = heightAt(ix * step - HALF, iz * step - HALF);
	}

	const fn = (x: number, z: number) => {
		const gx = Math.min(segments - 1e-6, Math.max(0, (x + HALF) / step));
		const gz = Math.min(segments - 1e-6, Math.max(0, (z + HALF) / step));
		const ix = Math.floor(gx);
		const iz = Math.floor(gz);
		const u = gx - ix;
		const v = gz - iz;
		const ha = heights[iz * row + ix];
		const hb = heights[(iz + 1) * row + ix];
		const hc = heights[(iz + 1) * row + ix + 1];
		const hd = heights[iz * row + ix + 1];
		return u + v <= 1 ? ha + (hd - ha) * u + (hb - ha) * v : hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);
	};
	cache.set(segments, fn);
	return fn;
};
