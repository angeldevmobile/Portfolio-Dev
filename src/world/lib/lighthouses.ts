import { heightAt, pathX, zonePeaks } from "./terrain";

/*
 * A lighthouse on the summit of every zone mountain, each with a little drone
 * port beside it. The tower stands on the highest point near the peak centre
 * (the height field's crags move it off the centre); the port juts out
 * towards the valley on a pylon, high enough to clear the slope under it.
 */

export interface Lighthouse {
	zoneId: string;
	/** Tower foot (y sunk a little into the rock) */
	x: number;
	z: number;
	y: number;
	/** Drone port: pad centre and the height of its deck */
	pad: { x: number; z: number; y: number };
	/** Bottom of the pad's pylon */
	padFoot: number;
}

/** Tower height to the lamp, and the pad's radius */
export const TOWER_H = 6.4;
export const LAMP_Y = 5.5;
export const PAD_R = 1.7;
/** How far the pad sits from the tower */
const PAD_OUT = 3.4;

const ring = (cx: number, cz: number, r: number, n = 8) =>
	Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r] as const);

export const placeLighthouses = (surface: (x: number, z: number) => number, zoneIds: string[]): Lighthouse[] =>
	zoneIds.map((zoneId) => {
		const peak = zonePeaks.find((p) => p.id === zoneId)!;
		// Highest spot within a few metres of the peak centre
		let bx = peak.x;
		let bz = peak.z;
		let best = -Infinity;
		for (let dx = -8; dx <= 8; dx += 1)
			for (let dz = -8; dz <= 8; dz += 1) {
				const h = heightAt(peak.x + dx, peak.z + dz);
				if (h > best) {
					best = h;
					bx = peak.x + dx;
					bz = peak.z + dz;
				}
			}
		// Sink the foot to the lowest ground under it, so it never floats
		const y = Math.min(surface(bx, bz), ...ring(bx, bz, 1.2).map(([x, z]) => surface(x, z))) - 0.3;

		// The port faces the path (Orion's, south down the valley)
		let ox = pathX(bz) - bx;
		let oz = peak.side === 0 ? 1 : 0;
		if (peak.side === 0) ox = 0;
		const len = Math.hypot(ox, oz) || 1;
		ox /= len;
		oz /= len;
		const px = bx + ox * PAD_OUT;
		const pz = bz + oz * PAD_OUT;
		const under = ring(px, pz, PAD_R).map(([x, z]) => surface(x, z));
		const padY = Math.max(y + 1.6, surface(px, pz) + 0.5, ...under.map((h) => h + 0.4));
		return { zoneId, x: bx, z: bz, y, pad: { x: px, z: pz, y: padY }, padFoot: Math.min(surface(px, pz), ...under) - 0.4 };
	});
