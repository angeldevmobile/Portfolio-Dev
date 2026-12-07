import { CLEARINGS } from "./trails";

/*
 * The rover track, in its clearing east of the town: a stadium-shaped loop
 * (two straights along x joined by two half circles). Pure numbers: where
 * the centre line runs, where a point sits along the lap, and the levelling
 * of the ground under it. The scene lays the asphalt, ramps and gantry.
 */

const c = CLEARINGS.track;

export const TRACK = {
	x: c.x,
	z: c.z,
	/** The ground is levelled to this height */
	y: 0.4,
	/** Half the length of each straight */
	straight: 14,
	/** Radius of the turns (centre line) */
	radius: 13,
	/** Half the width of the asphalt */
	halfWidth: 4,
	/** The start/finish line, on the south straight (x offset from the centre) */
	startX: -6,
};

const { x: CX, z: CZ, straight: S, radius: R } = TRACK;

/** Length of one lap along the centre line */
export const LAP_LENGTH = 4 * S + 2 * Math.PI * R;

export interface TrackCoord {
	/** Metres along the lap, from the south-west end of the south straight, going east */
	s: number;
	/** Distance from the centre line, positive outwards */
	d: number;
}

/** Where (x, z) sits along the loop and how far off its centre line */
export const trackCoord = (x: number, z: number): TrackCoord => {
	const lx = x - CX;
	const lz = z - CZ;
	if (Math.abs(lx) <= S) {
		// On a straight: south (+z) runs east, north runs west
		return lz >= 0 ? { s: lx + S, d: lz - R } : { s: 3 * S + Math.PI * R - lx, d: -lz - R };
	}
	const east = lx > 0;
	const ox = lx - (east ? S : -S);
	const d = Math.hypot(ox, lz) - R;
	// East turn: from south round to north through +x; west turn: north round to south through −x
	const a = east ? Math.atan2(ox, lz) : Math.atan2(-ox, -lz);
	return { s: (east ? 2 * S : 4 * S + Math.PI * R) + a * R, d };
};

/** A point on the centre line and the direction of travel there */
export const trackPoint = (s: number) => {
	const t = ((s % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
	const turn = Math.PI * R;
	if (t < 2 * S) return { x: CX - S + t, z: CZ + R, dx: 1, dz: 0 };
	if (t < 2 * S + turn) {
		const a = (t - 2 * S) / R;
		return { x: CX + S + Math.sin(a) * R, z: CZ + Math.cos(a) * R, dx: Math.cos(a), dz: -Math.sin(a) };
	}
	if (t < 4 * S + turn) return { x: CX + S - (t - 2 * S - turn), z: CZ - R, dx: -1, dz: 0 };
	const a = (t - 4 * S - turn) / R;
	return { x: CX - S - Math.sin(a) * R, z: CZ - Math.cos(a) * R, dx: -Math.cos(a), dz: Math.sin(a) };
};

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** Levels the loop, its infield and a margin, then blends back into the ground */
export const trackShape = (x: number, z: number, h: number) => {
	// Cheap reject: far outside the stadium's box
	if (Math.abs(x - CX) > S + R + 26 || Math.abs(z - CZ) > R + 26) return h;
	const out = Math.max(0, trackCoord(x, z).d - (TRACK.halfWidth + 5));
	if (out > 10) return h;
	return h + (TRACK.y - h) * (1 - smooth(0, 10, out));
};

/** On the asphalt (with a margin), for keeping grass off it */
export const onTrack = (x: number, z: number, margin = 0) => {
	if (Math.abs(x - CX) > S + R + TRACK.halfWidth + margin + 1 || Math.abs(z - CZ) > R + TRACK.halfWidth + margin + 1) return false;
	return Math.abs(trackCoord(x, z).d) < TRACK.halfWidth + margin;
};

/** A lap time as m:ss.s */
export const formatLap = (seconds: number) => {
	const m = Math.floor(seconds / 60);
	const s = seconds - m * 60;
	return `${m}:${s.toFixed(1).padStart(4, "0")}`;
};
