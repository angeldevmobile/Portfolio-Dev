import { CLEARINGS } from "./trails";

/*
 * The commits garden, in its clearing west of the valley between Blake and
 * Orion Playground: a year of GitHub contributions as a half ring of blocks
 * facing whoever arrives from the trail. Weeks run along the ring (oldest on
 * the visitor's left), weekdays outwards. Pure numbers; Garden.tsx builds it.
 */

const c = CLEARINGS.garden;

export const GARDEN = {
	x: c.x,
	z: c.z,
	/** Radius of the first weekday row, and the step between rows */
	inner: 13,
	row: 1,
	/** The ring spans this angle, centred on due west (away from the trail) */
	arc: Math.PI,
};

/** Where a day's block stands: week along the ring, weekday outwards */
export const dayPosition = (week: number, weekday: number, weeks: number) => {
	// From south (+z, the visitor's left facing west) round through west to north
	const a = Math.PI / 2 + ((week + 0.5) / weeks) * GARDEN.arc;
	const r = GARDEN.inner + weekday * GARDEN.row;
	return { x: GARDEN.x + Math.cos(a) * r, z: GARDEN.z + Math.sin(a) * r, angle: a };
};

/** In the garden's planted ring or on its centre pad, for keeping grass off */
export const inGarden = (x: number, z: number) => {
	const r = Math.hypot(x - GARDEN.x, z - GARDEN.z);
	if (r < 4) return true;
	return x <= GARDEN.x + 0.6 && r > GARDEN.inner - 0.8 && r < GARDEN.inner + GARDEN.row * 6 + 0.8;
};
