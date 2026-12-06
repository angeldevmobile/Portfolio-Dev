import { CLEARINGS } from "./trails";

/*
 * The data lake fills the clearing at the end of the east trail. Pure
 * numbers and the basin's shape: the terrain carves it, the scene floats the
 * water, the pier and the shore colliders on top.
 */

const c = CLEARINGS.lake;

export const LAKE = {
	x: c.x,
	z: c.z,
	/** Radius of the water disc; the visible shoreline sits about 2 m inside it */
	waterR: 16,
	waterY: -0.45,
	bedY: -2.4,
	/** The ground around the lake is levelled to this height */
	shoreY: 0.1,
	/** Invisible wall just inside the shoreline: walk round the lake, not into it */
	wallR: 15.6,
};

/** The pier runs from the west shore (where the trail arrives) towards the centre */
export const PIER = {
	z: LAKE.z,
	fromX: LAKE.x - 20,
	toX: LAKE.x - 6,
	halfWidth: 1.05,
	deckY: 0.3,
};

/** Terminal at the end of the pier */
export const LAKE_TERMINAL = { x: PIER.toX - 1.2, z: PIER.z };

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** Levels the shore and carves the basin; leaves everything else as it is */
export const lakeShape = (x: number, z: number, h: number) => {
	const d = Math.hypot(x - LAKE.x, z - LAKE.z);
	if (d > LAKE.waterR + 10) return h;
	const level = 1 - smooth(LAKE.waterR + 4, LAKE.waterR + 10, d);
	h += (LAKE.shoreY - h) * level;
	const bowl = 1 - smooth(LAKE.waterR - 7, LAKE.waterR + 0.5, d);
	return h + (LAKE.bedY - h) * bowl;
};

/** Over the water (with an optional margin, positive = a bit beyond the shore) */
export const inLake = (x: number, z: number, margin = 0) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.wallR + margin;

/** On the pier's deck footprint */
export const onPier = (x: number, z: number, margin = 0) =>
	x > PIER.fromX - margin && x < PIER.toX + margin && Math.abs(z - PIER.z) < PIER.halfWidth + margin;
