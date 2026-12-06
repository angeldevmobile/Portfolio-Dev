import { pathX, zonePeaks } from "./lib/terrain";
import { surfaceHeightFn } from "./lib/surface";
import { zones, type ZoneKind } from "./zones";
import { CLEARINGS, TRAILS, type TrailId } from "./lib/trails";
import { LAKE_TERMINAL, PIER, inLake, onPier } from "./lib/lake";

/*
 * Where the town, the signs and the characters go. Everything is placed
 * relative to the path: `side` −1 left / +1 right (walking north, towards −z),
 * `offset` metres from the path centre. Facing is worked out so fronts look
 * at the path.
 */

export type BuildingKind = "house" | "tower" | "dome" | "kiosk";

export interface Placed {
	x: number;
	z: number;
	/** Ground height under the footprint (top of the plinth) */
	y: number;
	/** Lowest ground under the footprint, for the plinth to reach down to */
	floor: number;
	/** Rotation about y so local +z faces the path */
	rotY: number;
}

export interface Building extends Placed {
	kind: BuildingKind;
	/** Footprint half-sizes */
	hw: number;
	hd: number;
	/** Height (for the collider) */
	h: number;
	seed: number;
}

export type SignKind = "welcome" | "ticker" | "signpost" | "junction";
/** A line on a junction sign: arrow + destination (a key of ui.world.trails) */
export interface SignLine {
	arrow: "←" | "→" | "↑";
	label: TrailId | "orion";
	/** Smaller second line, e.g. where the trail ends up */
	note?: TrailId;
}
export interface Sign extends Placed {
	kind: SignKind;
	lines?: SignLine[];
}

export type NpcKind = "waver" | "walker" | "drone";
export interface Npc {
	kind: NpcKind;
	/** Patrol from a to b (walker), stand at a (waver), circle around a (drone) */
	a: { x: number; z: number };
	b?: { x: number; z: number };
	tint: string;
	seed: number;
}

/*
 * A zone station: a holographic terminal beside the path that shows the
 * zone's content, and usually an energy barrier across the path just before
 * it. The town (experience, education) is base camp: open, no barriers. The
 * two Orion tools stand side by side behind one shared barrier.
 */
interface StationDef {
	zoneId: string;
	/** Energy barrier across the path before the zone; omitted = open */
	barrier?: boolean;
}

const STATION_DEFS: StationDef[] = [
	{ zoneId: "experience" },
	{ zoneId: "education" },
	{ zoneId: "smartremote", barrier: true },
	{ zoneId: "seam", barrier: true },
	{ zoneId: "flux-learning", barrier: true },
	{ zoneId: "flux", barrier: true },
	{ zoneId: "blake", barrier: true },
	{ zoneId: "contact", barrier: true },
	{ zoneId: "orion-playground", barrier: true },
	{ zoneId: "orion-vscode" },
	{ zoneId: "orion", barrier: true },
];

export const STATION_ZONES = STATION_DEFS.map((d) => d.zoneId);

/** Terminals away from the mountains (not counted with the constellations) */
export const LAKE_STATION = "lake";
export type StationKind = ZoneKind | "lake";

/*
 * Orion's peak stands across the end of the path and the last stretch is too
 * steep to walk, so its terminal waits at the foot of the slope, on the path.
 */
const ORION_TERMINAL_Z = -150;
const ORION_BARRIER_Z = -140;
const BARRIER_HALF_WIDTH = 13;

export interface Station {
	zoneId: string;
	kind: StationKind;
	projectId?: string;
	barrier?: Placed & { halfWidth: number };
	terminal: Placed;
	/** Cinematic shot when the terminal opens */
	shot: { from: [number, number, number]; to: [number, number, number] };
}

const SIZE: Record<BuildingKind, { hw: number; hd: number; h: number }> = {
	house: { hw: 2.4, hd: 2.2, h: 3.6 },
	tower: { hw: 1.8, hd: 1.8, h: 12 },
	dome: { hw: 3, hd: 3, h: 3.4 },
	kiosk: { hw: 1.1, hd: 0.9, h: 2.6 },
};

const BUILDINGS: { z: number; side: -1 | 1; offset: number; kind: BuildingKind }[] = [
	// The little town around the start
	{ z: 183, side: 1, offset: 5.6, kind: "kiosk" },
	{ z: 177, side: -1, offset: 9, kind: "house" },
	{ z: 169, side: 1, offset: 10, kind: "house" },
	{ z: 160, side: 1, offset: 16, kind: "tower" },
	{ z: 152, side: -1, offset: 10, kind: "house" },
	{ z: 139, side: 1, offset: 11, kind: "dome" },
	{ z: 116, side: -1, offset: 10, kind: "house" },
	// Outposts further up the valley
	{ z: 72, side: -1, offset: 14, kind: "tower" },
	// (kept clear of the barriers that cross the valley)
	{ z: 44, side: 1, offset: 12, kind: "dome" },
	{ z: 2, side: -1, offset: 10, kind: "house" },
	{ z: -28, side: 1, offset: 14, kind: "tower" },
	{ z: -64, side: -1, offset: 10, kind: "house" },
	{ z: -100, side: 1, offset: 12, kind: "dome" },
];

const SIGNS: { z: number; side: -1 | 1; offset: number; kind: SignKind; facing?: "start" }[] = [
	{ z: 181, side: -1, offset: 4.4, kind: "welcome", facing: "start" },
	{ z: 171, side: -1, offset: 4.2, kind: "ticker" },
	{ z: 136, side: 1, offset: 3.8, kind: "signpost", facing: "start" },
];

const at = (z: number, side: number, offset: number) => ({ x: pathX(z) + side * offset, z });

/** Footprint-aware ground placement */
const place = (
	surface: (x: number, z: number) => number,
	x: number,
	z: number,
	hw: number,
	hd: number,
	rotY: number,
): Placed => {
	const c = Math.cos(rotY);
	const s = Math.sin(rotY);
	let lo = Infinity;
	let hi = -Infinity;
	for (const [u, v] of [
		[-hw, -hd],
		[hw, -hd],
		[-hw, hd],
		[hw, hd],
		[0, 0],
	]) {
		const h = surface(x + u * c + v * s, z - u * s + v * c);
		lo = Math.min(lo, h);
		hi = Math.max(hi, h);
	}
	return { x, z, y: hi, floor: lo - 0.6, rotY };
};

/** Rotation that turns local +z towards the path centre (or towards the start) */
const faceTowards = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

/*
 * Camera in front of a hologram, aimed to its right so the hologram sits on
 * the left half of the screen (the DOM panel covers the right half)
 */
const shotFor = (terminal: Placed, surface: (x: number, z: number) => number, floor = -Infinity): Station["shot"] => {
	const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => {
		const c = Math.cos(terminal.rotY);
		const s = Math.sin(terminal.rotY);
		return [terminal.x + lx * c + lz * s, terminal.y + ly, terminal.z - lx * s + lz * c];
	};
	const to = toWorld(1.25, 2.35, 0);
	const from = toWorld(1.25, 2.9, 5.2);
	from[1] = Math.max(from[1], surface(from[0], from[2]) + 1.2, floor);
	return { from, to };
};

const cache = new Map<number, ReturnType<typeof build>>();

const build = (segments: number) => {
	const surface = surfaceHeightFn(segments);

	const buildings: Building[] = BUILDINGS.map((b, i) => {
		const { x, z } = at(b.z, b.side, b.offset);
		const rotY = faceTowards(x, z, pathX(z), z);
		const size = SIZE[b.kind];
		return { ...place(surface, x, z, size.hw, size.hd, rotY), kind: b.kind, ...size, seed: i * 7.31 };
	});

	const signs: Sign[] = SIGNS.map((s) => {
		const { x, z } = at(s.z, s.side, s.offset);
		// "start" signs look back down the valley, towards the player arriving
		const rotY = s.facing === "start" ? faceTowards(x, z, pathX(z + 12), z + 12) : faceTowards(x, z, pathX(z), z);
		return { ...place(surface, x, z, 0.3, 0.3, rotY), kind: s.kind };
	});

	// Junction signs: just before each trail leaves, on its side, facing the explorer coming up the valley
	for (const trail of TRAILS) {
		if (trail.ring) continue;
		const z0 = trail.points[0].z + 3.5;
		const { x, z } = at(z0, trail.side, 3.6);
		const rotY = faceTowards(x, z, pathX(z + 12), z + 12);
		// Walking north, the explorer's left is −x
		const arrow = trail.side < 0 ? "←" : "→";
		const lines: SignLine[] = [
			trail.id === trail.to ? { arrow, label: trail.id } : { arrow, label: trail.id, note: trail.to },
			{ arrow: "↑", label: "orion" },
		];
		signs.push({ ...place(surface, x, z, 0.3, 0.3, rotY), kind: "junction", lines });
	}

	const npcs: Npc[] = [
		{ kind: "waver", a: at(183.5, -1, 6.6), tint: "#8b9bc0", seed: 1 },
		{ kind: "walker", a: at(173, -1, 7.5), b: at(156, -1, 7.5), tint: "#a3b0cf", seed: 2 },
		{ kind: "walker", a: at(143, 1, 5.4), b: at(172, 1, 5.4), tint: "#6f7fa6", seed: 3 },
		{ kind: "walker", a: at(28, 1, 5.4), b: at(6, 1, 5.4), tint: "#8b9bc0", seed: 4 },
		{ kind: "drone", a: at(160, 1, 16), tint: "#cbd5e1", seed: 5 },
		{ kind: "drone", a: at(-28, 1, 14), tint: "#cbd5e1", seed: 6 },
	];

	const stations: Station[] = STATION_DEFS.map(({ zoneId: id, barrier: hasBarrier }) => {
		const zone = zonePeaks.find((zz) => zz.id === id)!;
		const kind = zones.find((zz) => zz.id === id)!.kind;
		const summit = zone.side === 0;

		// Barrier across the path, 16 m before the zone (the walk goes towards −z)
		const bz = summit ? ORION_BARRIER_Z : zone.z + 16;
		const bx = pathX(bz);
		const barrierRot = faceTowards(bx, bz, pathX(bz + 10), bz + 10);

		// Terminal on the zone's side, its screen facing the path; Orion's sits on
		// the path itself, facing the explorer coming up the valley
		const tz = summit ? ORION_TERMINAL_Z : zone.z + 4;
		const tx = pathX(tz) + zone.side * 5.2;
		const facing = summit ? faceTowards(tx, tz, pathX(tz + 10), tz + 10) : faceTowards(tx, tz, pathX(tz), tz + 3);
		const terminal = place(surface, tx, tz, 0.8, 0.8, facing);
		return {
			zoneId: id,
			kind,
			projectId: zone.projectId,
			barrier: hasBarrier ? { ...place(surface, bx, bz, 0.5, 0.5, barrierRot), halfWidth: BARRIER_HALF_WIDTH } : undefined,
			terminal,
			shot: shotFor(terminal, surface),
		};
	});

	// The lake's stats terminal stands on the end of the pier, facing the shore
	const lakeTerminal: Placed = {
		x: LAKE_TERMINAL.x,
		z: LAKE_TERMINAL.z,
		y: PIER.deckY,
		floor: PIER.deckY,
		rotY: faceTowards(LAKE_TERMINAL.x, LAKE_TERMINAL.z, LAKE_TERMINAL.x - 10, LAKE_TERMINAL.z),
	};
	const extraStations: Station[] = [
		{ zoneId: LAKE_STATION, kind: "lake", terminal: lakeTerminal, shot: shotFor(lakeTerminal, surface, PIER.deckY + 1.6) },
	];

	const clearings = [
		...buildings.map((b) => ({ x: b.x, z: b.z, r: Math.max(b.hw, b.hd) + 0.8 })),
		...stations.map((st) => ({ x: st.terminal.x, z: st.terminal.z, r: 1.6 })),
	];

	/** True where grass (or anything else) should not grow */
	const blocked = (x: number, z: number) =>
		inLake(x, z, 0.8) ||
		onPier(x, z, 0.4) ||
		// The AI core's plaza
		Math.hypot(x - CLEARINGS.core.x, z - CLEARINGS.core.z) < 14.3 || clearings.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);

	return { buildings, signs, npcs, stations, extraStations, blocked, surface };
};

export const getLayout = (segments: number) => {
	let hit = cache.get(segments);
	if (!hit) {
		hit = build(segments);
		cache.set(segments, hit);
	}
	return hit;
};
