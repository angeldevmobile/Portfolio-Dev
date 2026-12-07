/*
 * The lookout: a round hill closing the head of the valley, south of the
 * town, with a zigzag trail across its north face and a deck on the summit
 * looking up the whole valley to Orion. Pure numbers: the hill's shape and
 * the trail's switchbacks (the trail network draws and flattens nothing
 * here, the hill overrides the ground under it).
 */

export const LOOKOUT = {
	/** Summit centre */
	x: 23,
	z: 250,
	/** Height of the summit plateau above the valley floor */
	h: 16,
	/** Flat summit radius, and where the hill meets the ground */
	top: 8,
	base: 50,
};

const { x: CX, z: CZ, h: H, top: RT, base: RB } = LOOKOUT;

/** A point on the hill by radius and angle (0 = due north, towards the valley; positive = east) */
export const onHill = (r: number, angle: number): [number, number] => {
	const a = (angle * Math.PI) / 180;
	return [CX + Math.sin(a) * r, CZ - Math.cos(a) * r];
};

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** Height of the hill alone at radius r */
export const hillHeight = (r: number) => H * (1 - smooth(RT, RB, r));

/** Radii of the switchback rows, foot to summit, and how far east/west the legs swing (degrees) */
const ROWS = [41, 34, 27.5, 21.5, 15.5];
const SWING = 34;
/** Radius of each hairpin bend */
const BEND = 2.5;

/** Level landings at the hairpins (the ground is cut and filled round them) */
const LANDINGS: { x: number; z: number; h: number }[] = [];
const xz = ([x, z]: [number, number]) => ({ x, z });

/**
 * The switchbacks, from the foot of the hill to the summit's east rim. Each
 * leg is an arc that keeps closing on the summit (a straight chord would
 * bulge uphill in the middle), and each hairpin a half circle beyond the
 * leg's end, so the climb spreads evenly instead of piling up in the bends.
 */
export const LOOKOUT_VIA: [number, number][] = (() => {
	const pts: [number, number][] = [];
	const deg = 180 / Math.PI;
	for (let i = 0; i < ROWS.length; i++) {
		const side = i % 2 === 0 ? -1 : 1;
		// Leg: from this row on one side to the next row on the other
		const r0 = i === 0 ? ROWS[0] : ROWS[i] - BEND;
		const r1 = (ROWS[i + 1] ?? LOOKOUT.top + 2) + (i < ROWS.length - 1 ? BEND : 0);
		const a0 = side * SWING;
		const a1 = i < ROWS.length - 1 ? -side * SWING : 40;
		const steps = Math.max(2, Math.round((Math.abs(a1 - a0) / deg) * ((r0 + r1) / 2) / 4));
		for (let k = 0; k <= steps; k++) {
			const t = k / steps;
			pts.push(onHill(r0 + (r1 - r0) * t, a0 + (a1 - a0) * t));
		}
		if (i === ROWS.length - 1) break;
		// Hairpin round the next row's corner, bulging outwards past the leg's end
		const rc = ROWS[i + 1];
		LANDINGS.push({ ...xz(onHill(rc, a1 + (-side * 0.6 * BEND * deg) / rc)), h: hillHeight(rc) });
		for (let k = 1; k < 4; k++) {
			const t = (k / 4) * Math.PI;
			const r = rc + Math.cos(t) * BEND;
			pts.push(onHill(r, a1 + (-side * Math.sin(t) * BEND * deg) / rc));
		}
	}
	return pts;
})();

/** The deck: on the north rim, a little west of due north, looking out over the valley */
export const DECK = (() => {
	const angle = -12;
	const [x, z] = onHill(RT + 2, angle);
	const a = (angle * Math.PI) / 180;
	return { x, z, y: H + 0.12, dirX: Math.sin(a), dirZ: -Math.cos(a), length: 7, width: 6 };
})();

/** A landing's flat middle, and where it has blended back into the hillside */
const LANDING_IN = 2.5;
const LANDING_OUT = 8;
const landingFlat = (x: number, z: number) => {
	let w = 0;
	for (const l of LANDINGS) w = Math.max(w, 1 - smooth(LANDING_IN, LANDING_OUT, Math.hypot(x - l.x, z - l.z)));
	return w;
};

/**
 * The hill replaces the mountains under it (the gentle floor noise `floor`
 * stays, except on the flat summit) and lets them back in beyond its foot.
 */
export const lookoutShape = (x: number, z: number, h: number, floor: number) => {
	const r = Math.hypot(x - CX, z - CZ);
	if (r > RB + 14) return h;
	const back = smooth(RB - 4, RB + 14, r);
	let hill = hillHeight(r);
	for (const l of LANDINGS) {
		const d = Math.hypot(x - l.x, z - l.z);
		if (d < LANDING_OUT) hill += (l.h - hill) * (1 - smooth(LANDING_IN, LANDING_OUT, d));
	}
	return hill + floor * smooth(RT, RT + 6, r) * (1 - landingFlat(x, z)) + (h - floor) * back;
};

/** On the deck (with a margin), for keeping grass off it */
export const onDeck = (x: number, z: number, margin = 0) => {
	const dx = x - DECK.x;
	const dz = z - DECK.z;
	const along = dx * DECK.dirX + dz * DECK.dirZ;
	const across = dx * -DECK.dirZ + dz * DECK.dirX;
	return Math.abs(along) < DECK.length / 2 + margin && Math.abs(across) < DECK.width / 2 + margin;
};
