import { CLEARINGS } from "./trails";

/*
 * The football pitch, in its clearing beside the west trail. Pure numbers and
 * the levelling of the ground: the terrain flattens it, the scene lays the
 * turf, goals, boards and ball on top. The long axis runs east–west (x).
 */

const c = CLEARINGS.pitch;

export const PITCH = {
	x: c.x,
	z: c.z,
	/** Half length (x) and half width (z) of the playing area */
	halfL: 14,
	halfW: 8.5,
	/** The ground is levelled to this height */
	y: 0.25,
	/** Goal mouth: half width, height and depth of the net */
	goalHalf: 2,
	goalH: 1.6,
	goalDepth: 1.2,
	/** Low boards round the pitch, this far beyond the lines */
	boardGap: 1.6,
	boardH: 0.5,
	/** Openings in the middle of both long sides */
	entryHalf: 1.9,
};

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** Distance from (x, z) to the levelled rectangle (pitch, boards and a margin); 0 inside */
const outside = (x: number, z: number) => {
	const dx = Math.max(0, Math.abs(x - PITCH.x) - (PITCH.halfL + 4));
	const dz = Math.max(0, Math.abs(z - PITCH.z) - (PITCH.halfW + 4));
	return Math.hypot(dx, dz);
};

/** Levels the pitch and blends back into the ground around it */
export const pitchShape = (x: number, z: number, h: number) => {
	const d = outside(x, z);
	if (d > 9) return h;
	return h + (PITCH.y - h) * (1 - smooth(0, 9, d));
};

/** On the pitch or its boards (with a margin), for keeping grass off it */
export const onPitch = (x: number, z: number, margin = 0) =>
	Math.abs(x - PITCH.x) < PITCH.halfL + PITCH.boardGap + 1.2 + margin && Math.abs(z - PITCH.z) < PITCH.halfW + PITCH.boardGap + margin;
