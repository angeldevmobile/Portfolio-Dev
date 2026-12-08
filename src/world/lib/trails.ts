import { pathX } from "./pathLine";
import { LOOKOUT, LOOKOUT_VIA } from "./lookout";

/*
 * The trail network: narrow gravel trails that leave the main path and lead
 * into the side valleys. Each one is a smooth curve through a few control
 * points, resampled every couple of metres. The terrain flattens a corridor
 * along every trail (and a round clearing at each destination), so whatever
 * lies at the end of a trail is always walkable.
 *
 * Pure data and maths, no three.js: the terrain height field imports it.
 */

export type TrailId = "lake" | "core" | "west" | "lakeRing" | "track" | "lookout" | "garden";
export type ClearingId = "lake" | "core" | "pitch" | "track" | "lookout" | "garden";

export interface Clearing {
	id: ClearingId;
	x: number;
	z: number;
	/** Flat radius */
	r: number;
}

/** Destinations: the data lake (east), the AI core (west), the football pitch (beside the west trail) and the rover track (east of the town) */
export const CLEARINGS: Record<ClearingId, Clearing> = {
	lake: { id: "lake", x: 165, z: 95, r: 30 },
	core: { id: "core", x: -165, z: -25, r: 28 },
	pitch: { id: "pitch", x: -128, z: 52, r: 24 },
	track: { id: "track", x: 120, z: 176, r: 34 },
	lookout: { id: "lookout", x: LOOKOUT.x, z: LOOKOUT.z, r: LOOKOUT.top },
	garden: { id: "garden", x: -150, z: -100, r: 22 },
};

interface PathDef {
	id: TrailId;
	/** Where it leaves the main path (world z) and towards which side */
	junctionZ: number;
	side: -1 | 1;
	/** Control points after the junction, the last one on the destination's rim */
	via: [number, number][];
	/** Destination clearing (for labels and signs) */
	to: ClearingId;
}

/** A closed loop round a clearing (the lake circuit) */
interface RingDef {
	id: TrailId;
	ring: { clearing: ClearingId; r: number };
	to: ClearingId;
}

type TrailDef = PathDef | RingDef;

const DEFS: TrailDef[] = [
	// West through the pass between Blake and Orion Playground, to the commits garden: across its clearing, up to the board
	{ id: "garden", junctionZ: -92, side: -1, via: [[-42, -92.5], [-80, -94], [-110, -97], [-128, -99.6], [-140, -100]], to: "garden" },
	// From the head of the valley, zigzagging up the hill behind the town to the lookout
	{ id: "lookout", junctionZ: 199, side: -1, via: LOOKOUT_VIA, to: "lookout" },
	// East from the town, between the kiosk and the first house, out to the rover track
	{ id: "track", junctionZ: 175, side: 1, via: [[44, 175.5], [66, 176.5], [86, 176]], to: "track" },
	// East, through the pass between Education and SEAM
	{ id: "lake", junctionZ: 88, side: 1, via: [[42, 87], [82, 90], [112, 95], [134, 95.8], [144, 95.4]], to: "lake" },
	// Round the data lake, crossing the end of the east trail
	{ id: "lakeRing", ring: { clearing: "lake", r: 21 }, to: "lake" },
	// West, through the pass between Flux Learning and Blake
	{ id: "core", junctionZ: -20, side: -1, via: [[-40, -21], [-82, -23], [-115, -26], [-138, -26], [-151, -25.4]], to: "core" },
	// From the town, round the back of Experience and SmartRemote, down to the AI core: a loop
	{
		id: "west",
		junctionZ: 125,
		side: -1,
		via: [[-30, 123], [-78, 118], [-120, 102], [-148, 72], [-160, 38], [-164, 3], [-165, -11.5]],
		to: "core",
	},
];

/** Half the width of a trail, in metres (the main path is 2.3) */
export const TRAIL_HALF_WIDTH = 1.25;
/** Spacing of the resampled points */
const STEP = 2;
/** The mountains come back over this distance beyond the trail's edge */
export const TRAIL_FALLOFF = 42;

export interface TrailPoint {
	x: number;
	z: number;
	/** Metres from the junction */
	s: number;
}

export interface Trail {
	id: TrailId;
	to: ClearingId;
	side: -1 | 1;
	/** Closed loop round its clearing: no junction, no sign */
	ring: boolean;
	points: TrailPoint[];
	length: number;
	/** Bounding box of the centre line */
	minX: number;
	maxX: number;
	minZ: number;
	maxZ: number;
}

/** Uniform Catmull-Rom between p1 and p2 */
const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) =>
	0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);

const bounds = (points: TrailPoint[]) => ({
	minX: Math.min(...points.map((p) => p.x)),
	maxX: Math.max(...points.map((p) => p.x)),
	minZ: Math.min(...points.map((p) => p.z)),
	maxZ: Math.max(...points.map((p) => p.z)),
});

const buildRing = (def: RingDef): Trail => {
	const c = CLEARINGS[def.ring.clearing];
	const r = def.ring.r;
	const length = 2 * Math.PI * r;
	const n = Math.round(length / STEP);
	const points: TrailPoint[] = [];
	for (let i = 0; i <= n; i++) {
		const a = (i / n) * Math.PI * 2;
		points.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, s: (i / n) * length });
	}
	return { id: def.id, to: def.to, side: 1, ring: true, points, length, ...bounds(points) };
};

const buildTrail = (def: TrailDef): Trail => {
	if ("ring" in def) return buildRing(def);
	const jx = pathX(def.junctionZ);
	// Start on the path's centre line, then leave it square
	const ctrl: [number, number][] = [[jx, def.junctionZ], [jx + def.side * 8, def.junctionZ], ...def.via];
	// Phantom ends so the curve passes through the first and last points
	const pts = [
		[2 * ctrl[0][0] - ctrl[1][0], 2 * ctrl[0][1] - ctrl[1][1]],
		...ctrl,
		[2 * ctrl[ctrl.length - 1][0] - ctrl[ctrl.length - 2][0], 2 * ctrl[ctrl.length - 1][1] - ctrl[ctrl.length - 2][1]],
	];

	// Dense samples along the curve, then resampled at an even spacing
	const dense: { x: number; z: number }[] = [];
	for (let i = 1; i < pts.length - 2; i++) {
		for (let k = 0; k < 40; k++) {
			const t = k / 40;
			dense.push({
				x: catmull(pts[i - 1][0], pts[i][0], pts[i + 1][0], pts[i + 2][0], t),
				z: catmull(pts[i - 1][1], pts[i][1], pts[i + 1][1], pts[i + 2][1], t),
			});
		}
	}
	const last = ctrl[ctrl.length - 1];
	dense.push({ x: last[0], z: last[1] });

	const points: TrailPoint[] = [{ ...dense[0], s: 0 }];
	let s = 0;
	let next = STEP;
	for (let i = 1; i < dense.length; i++) {
		const a = dense[i - 1];
		const b = dense[i];
		const seg = Math.hypot(b.x - a.x, b.z - a.z);
		while (s + seg >= next) {
			const t = (next - s) / seg;
			points.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, s: next });
			next += STEP;
		}
		s += seg;
	}
	if (s - points[points.length - 1].s > 0.2) points.push({ ...dense[dense.length - 1], s });

	return { id: def.id, to: def.to, side: def.side, ring: false, points, length: s, ...bounds(points) };
};

export const TRAILS: Trail[] = DEFS.map(buildTrail);

export interface TrailHit {
	trail: Trail;
	/** Distance from the centre line */
	d: number;
	/** Metres along the trail of the closest point */
	s: number;
	/** The closest point on the centre line */
	px: number;
	pz: number;
}

/** Closest point on one trail, or null when (x, z) is further than `within` from its bounding box */
export const hitTrail = (trail: Trail, x: number, z: number, within = Infinity): TrailHit | null => {
	if (x < trail.minX - within || x > trail.maxX + within || z < trail.minZ - within || z > trail.maxZ + within) return null;
	let best = Infinity;
	let bestS = 0;
	let px = 0;
	let pz = 0;
	const pts = trail.points;
	for (let i = 1; i < pts.length; i++) {
		const a = pts[i - 1];
		const b = pts[i];
		const ex = b.x - a.x;
		const ez = b.z - a.z;
		const len2 = ex * ex + ez * ez;
		const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / len2));
		const cx = a.x + ex * t;
		const cz = a.z + ez * t;
		const d2 = (x - cx) ** 2 + (z - cz) ** 2;
		if (d2 < best) {
			best = d2;
			bestS = a.s + (b.s - a.s) * t;
			px = cx;
			pz = cz;
		}
	}
	return { trail, d: Math.sqrt(best), s: bestS, px, pz };
};

/** Closest trail of all, within `within` metres of its bounding box */
export const nearestTrail = (x: number, z: number, within = Infinity): TrailHit | null => {
	let hit: TrailHit | null = null;
	for (const trail of TRAILS) {
		const h = hitTrail(trail, x, z, within);
		if (h && (!hit || h.d < hit.d)) hit = h;
	}
	return hit;
};

/** Distance from (x, z) to the edge of the nearest clearing (negative inside) */
export const clearingDistance = (x: number, z: number) => {
	let d = Infinity;
	for (const c of Object.values(CLEARINGS)) d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r);
	return d;
};

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** 0 on a trail or in a clearing, 1 far from all of them: scales the mountains down */
export const trailMask = (x: number, z: number) => {
	const flat = TRAIL_HALF_WIDTH + 2;
	let m = smooth(0, TRAIL_FALLOFF, clearingDistance(x, z));
	if (m === 0) return 0;
	const hit = nearestTrail(x, z, flat + TRAIL_FALLOFF);
	if (hit) m = Math.min(m, smooth(flat, flat + TRAIL_FALLOFF, hit.d));
	return m;
};

/** On a trail's gravel (or its clearing), with some margin */
export const onTrail = (x: number, z: number, margin = 0) => {
	const hit = nearestTrail(x, z, TRAIL_HALF_WIDTH + margin);
	return !!hit && hit.d < TRAIL_HALF_WIDTH + margin;
};
