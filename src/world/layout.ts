import { pathX, zonePeaks } from "./lib/terrain";
import { surfaceHeightFn } from "./lib/surface";
import { zones, type ZoneKind } from "./zones";
import { CLEARINGS, TRAILS, type ClearingId, type TrailId } from "./lib/trails";
import { LAKE, LAKE_TERMINAL, PIER, inLake, onPier } from "./lib/lake";
import { onPitch } from "./lib/pitch";
import { TRACK, onTrack } from "./lib/track";
import { LOOKOUT, onDeck, onHill } from "./lib/lookout";
import { GARDEN, inGarden } from "./lib/garden";
import { placeLighthouses } from "./lib/lighthouses";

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
	note?: TrailId | ClearingId;
}
export interface Sign extends Placed {
	kind: SignKind;
	lines?: SignLine[];
}

export type NpcKind = "waver" | "walker" | "drone" | "guard" | "tech" | "fisher" | "pet" | "chat";
export type Gear = "helmet" | "pack" | "lantern" | "visor" | "antenna";
export interface Npc {
	kind: NpcKind;
	/**
	 * Stand at a (waver, fisher), patrol a→b or along `route` (walker), circle
	 * round a (drone), guard a then step to b (guard), work at a and fetch from
	 * b (tech), live at a (pet), huddle round a (chat)
	 */
	a: { x: number; z: number };
	b?: { x: number; z: number };
	route?: { x: number; z: number }[];
	/** Resting yaw */
	face?: number;
	/** The barrier a guard watches */
	zoneId?: string;
	/** Bots in a chat group */
	count?: number;
	tint: string;
	seed: number;
	scale?: number;
	gear?: Gear[];
	/** Left out on low quality */
	extra?: boolean;
	/** Drones: flight radius and height above the ground */
	radius?: number;
	alt?: number;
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
const xz = ([x, z]: [number, number]) => ({ x, z });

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

/** A stretch of a trail, between two fractions of its length */
const trailStretch = (id: TrailId, from: number, to: number) => {
	const trail = TRAILS.find((t) => t.id === id)!;
	return trail.points.filter((p) => p.s >= trail.length * from && p.s <= trail.length * to).map(({ x, z }) => ({ x, z }));
};

const aroundLake = (angle: number, r: number) => ({ x: LAKE.x + Math.cos(angle) * r, z: LAKE.z + Math.sin(angle) * r });

/*
 * The robots. Walkers keep between barriers (they would walk through them);
 * the guards stand on the explorer's side of a barrier, 2.5 m before it.
 */
const placeNpcs = (stations: Station[]): Npc[] => {
	const npcs: Npc[] = [
		// Town
		{ kind: "waver", a: at(183.5, -1, 6.6), tint: "#8b9bc0", seed: 1, gear: ["antenna"] },
		{ kind: "walker", a: at(173, -1, 7.5), b: at(156, -1, 7.5), tint: "#a3b0cf", seed: 2, gear: ["pack"] },
		{ kind: "walker", a: at(143, 1, 5.4), b: at(172, 1, 5.4), tint: "#6f7fa6", seed: 3, scale: 1.1, gear: ["helmet"] },
		{ kind: "chat", a: at(146, -1, 6.2), count: 3, tint: "", seed: 1.3 },
		{ kind: "pet", a: at(178, 1, 6.4), tint: "#7dd3c0", seed: 7, gear: ["antenna"] },
		{ kind: "drone", a: at(160, 1, 16), tint: "#8b9bc0", seed: 5, radius: 8, alt: 11 },
		// The rover track: a marshal by the start line, a pit crew in the infield
		{
			kind: "waver",
			a: { x: TRACK.x + TRACK.startX - 1.5, z: TRACK.z + TRACK.radius + TRACK.halfWidth + 2.2 },
			face: Math.PI,
			tint: "#fbbf24",
			seed: 13,
			gear: ["helmet"],
		},
		{ kind: "chat", a: { x: TRACK.x - 3, z: TRACK.z + TRACK.radius - TRACK.halfWidth - 4.5 }, count: 3, tint: "", seed: 4.7, extra: true },
		// The lookout: a robot on the summit, turned to greet whoever comes up the zigzag
		{ kind: "waver", a: xz(onHill(4.5, 70)), face: Math.atan2(onHill(10, 40)[0] - onHill(4.5, 70)[0], onHill(10, 40)[1] - onHill(4.5, 70)[1]), tint: "#7dd3c0", seed: 14, gear: ["visor", "antenna"] },
		{ kind: "drone", a: { x: LOOKOUT.x - 14, z: LOOKOUT.z - 22 }, tint: "#1f6f78", seed: 15, radius: 9, alt: 14, extra: true },
		// The commits garden: a gardener tending the ring, and a pair talking it over by the board
		{ kind: "walker", a: { x: GARDEN.x - 4, z: GARDEN.z + 10.8 }, route: [{ x: GARDEN.x - 4, z: GARDEN.z + 10.8 }, { x: GARDEN.x - 11, z: GARDEN.z + 3.2 }, { x: GARDEN.x - 11, z: GARDEN.z - 3.2 }, { x: GARDEN.x - 4, z: GARDEN.z - 10.8 }], tint: "#86efac", seed: 16, gear: ["helmet", "pack"] },
		{ kind: "chat", a: { x: GARDEN.x + 9.5, z: GARDEN.z + 4.5 }, count: 2, tint: "", seed: 5.3, extra: true },
		// Up the valley
		{ kind: "walker", a: at(64, -1, 5.2), b: at(44, -1, 5.2), tint: "#c4b5fd", seed: 8, gear: ["lantern"], scale: 0.92, extra: true },
		{ kind: "walker", a: at(28, 1, 5.4), b: at(6, 1, 5.4), tint: "#8b9bc0", seed: 4, gear: ["visor"] },
		{ kind: "chat", a: at(-62, 1, 6.6), count: 2, tint: "", seed: 2.6, extra: true },
		{ kind: "walker", a: at(-82, -1, 5.4), b: at(-104, -1, 5.4), tint: "#f0abfc", seed: 9, gear: ["pack", "lantern"], extra: true },
		{ kind: "drone", a: at(-10, 1, 9), b: at(-62, -1, 9), tint: "#34477e", seed: 6, alt: 10 },
		{ kind: "drone", a: at(100, 1, 6), b: at(40, -1, 6), tint: "#5b4b9e", seed: 24, alt: 18, extra: true },
		{ kind: "drone", a: at(-190, 1, 12), tint: "#8b9bc0", seed: 27, radius: 8, alt: 15, extra: true },
		// Trails
		{ kind: "walker", a: { x: 0, z: 0 }, route: trailStretch("lake", 0.18, 0.6), tint: "#7dd3c0", seed: 10, gear: ["pack", "antenna"] },
		{ kind: "walker", a: { x: 0, z: 0 }, route: trailStretch("core", 0.2, 0.62), tint: "#a3b0cf", seed: 11, gear: ["visor"] },
		{ kind: "walker", a: { x: 0, z: 0 }, route: trailStretch("west", 0.15, 0.45), tint: "#c4b5fd", seed: 12, gear: ["lantern", "helmet"], extra: true },
		// The lake: fishers on the shore, a huddle by the trail's arrival, a pet, a drone
		...[0.62, 2.35, -1.25].map(
			(angle, i): Npc => ({
				kind: "fisher",
				a: aroundLake(angle, 15.2),
				tint: ["#8b9bc0", "#7dd3c0", "#c4b5fd"][i],
				seed: 13 + i,
				gear: [["helmet"], ["lantern"], ["pack"]][i] as Gear[],
				extra: i === 2,
			}),
		),
		{ kind: "chat", a: aroundLake(2.55, 26.5), count: 3, tint: "", seed: 3.9 },
		{ kind: "pet", a: aroundLake(-0.5, 26), tint: "#f0abfc", seed: 16, extra: true },
		{ kind: "drone", a: { x: LAKE.x, z: LAKE.z }, tint: "#5b4b9e", seed: 17, radius: 12, alt: 9, extra: true },
		// More of the fleet: filming the football, chasing laps, over the garden and the core
		{ kind: "drone", a: { x: CLEARINGS.pitch.x, z: CLEARINGS.pitch.z }, tint: "#9f3a5a", seed: 19, radius: 10, alt: 7 },
		{ kind: "drone", a: { x: TRACK.x - 22, z: TRACK.z }, b: { x: TRACK.x + 22, z: TRACK.z }, tint: "#a16207", seed: 21, alt: 10 },
		{ kind: "drone", a: { x: GARDEN.x, z: GARDEN.z }, tint: "#2f7f5f", seed: 22, radius: 9, alt: 9 },
		{ kind: "drone", a: { x: CLEARINGS.core.x, z: CLEARINGS.core.z }, tint: "#5b4b9e", seed: 23, radius: 11, alt: 17, extra: true },
	];

	// Guards at four barriers, on the side away from the zone
	const GUARDED: { zoneId: string; gear: Gear[]; extra?: boolean }[] = [
		{ zoneId: "smartremote", gear: ["helmet", "visor"] },
		{ zoneId: "seam", gear: ["helmet"], extra: true },
		{ zoneId: "flux", gear: ["helmet", "antenna"] },
		{ zoneId: "contact", gear: ["helmet", "lantern"], extra: true },
	];
	GUARDED.forEach(({ zoneId, gear, extra }, i) => {
		const st = stations.find((s) => s.zoneId === zoneId);
		const zone = zonePeaks.find((z) => z.id === zoneId);
		if (!st?.barrier || !zone) return;
		const side = -zone.side || 1;
		const z = st.barrier.z + 2.5;
		const a = at(z, side, 3.2);
		npcs.push({
			kind: "guard",
			a,
			b: at(z + 0.8, side, 6.6),
			face: faceTowards(a.x, a.z, pathX(z + 10), z + 10),
			zoneId,
			tint: "#5b6b94",
			seed: 20 + i,
			scale: 1.12,
			gear,
			extra,
		});
	});

	// Technicians beside three terminals, with a stack of data boxes behind them
	const TECHS: { zoneId: string; tint: string; gear: Gear[]; extra?: boolean }[] = [
		{ zoneId: "education", tint: "#a3b0cf", gear: ["visor", "pack"] },
		{ zoneId: "seam", tint: "#7dd3c0", gear: ["helmet"] },
		{ zoneId: "contact", tint: "#c4b5fd", gear: ["antenna"], extra: true },
	];
	TECHS.forEach(({ zoneId, tint, gear, extra }, i) => {
		const st = stations.find((s) => s.zoneId === zoneId);
		const zone = zonePeaks.find((z) => z.id === zoneId);
		if (!st || !zone) return;
		const t = st.terminal;
		const a = at(t.z + 1.3, zone.side, 6.5);
		npcs.push({ kind: "tech", a, b: at(t.z + 4.5, zone.side, 8.8), face: faceTowards(a.x, a.z, t.x, t.z), tint, seed: 30 + i, gear, extra });
	});

	return npcs;
};

/*
 * Data fragments: ten crystals hidden off the path, behind buildings, round
 * the lake, past the AI core and along the trails. All within walking reach
 * (checked against the robot's slope limit).
 */
export interface Fragment {
	id: string;
	x: number;
	y: number;
	z: number;
}

const placeFragments = (surface: (x: number, z: number) => number): Fragment[] => {
	const west = TRAILS.find((t) => t.id === "west")!;
	const mid = west.points.reduce((best, p) => (Math.abs(p.s - west.length * 0.55) < Math.abs(best.s - west.length * 0.55) ? p : best));
	const spots: { x: number; z: number; y?: number }[] = [
		at(177, -1, 13.5), // behind the first house in town
		at(139, 1, 16.5), // behind the dome
		at(72, -1, 19), // behind the outpost tower
		aroundLake(0.35, 27), // the lake's far shore
		{ x: PIER.toX - 0.4, z: PIER.z - 0.65, y: PIER.deckY }, // the tip of the pier
		{ x: CLEARINGS.core.x, z: CLEARINGS.core.z - 18.5 }, // past the AI core's plaza
		{ x: mid.x - 12, z: mid.z + 12 }, // off the west trail, outside its bend
		at(-30, -1, 21), // up the valley side, between Flux and Blake
		at(-100, 1, 19), // beyond the contact tower
		at(-147, -1, 12), // at the foot of Orion
	];
	return spots.map((p, i) => ({ id: `f${i + 1}`, x: p.x, z: p.z, y: (p.y ?? surface(p.x, p.z)) + 1 }));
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

	const npcs = placeNpcs(stations);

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
		// Where robots stand and work, so the grass doesn't swallow them
		...npcs.flatMap((n) => {
			if (n.kind === "chat") return [{ ...n.a, r: 2 }];
			if (n.kind === "waver") return [{ ...n.a, r: 1 }];
			if ((n.kind === "tech" || n.kind === "guard") && n.b) {
				const b = n.b;
				// A corridor from a to b (and on to the tech's box stack)
				return Array.from({ length: 6 }, (_, i) => {
					const k = i / 4;
					return { x: n.a.x + (b.x - n.a.x) * k, z: n.a.z + (b.z - n.a.z) * k, r: 1.1 };
				});
			}
			return [];
		}),
	];

	/** True where grass (or anything else) should not grow */
	const blocked = (x: number, z: number) =>
		inLake(x, z, 0.8) ||
		onPier(x, z, 0.4) ||
		onPitch(x, z, 1) ||
		onTrack(x, z, 0.8) ||
		onDeck(x, z, 0.6) ||
		inGarden(x, z) ||
		// The AI core's plaza
		Math.hypot(x - CLEARINGS.core.x, z - CLEARINGS.core.z) < 14.3 || clearings.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);

	const fragments = placeFragments(surface);
	const lighthouses = placeLighthouses(surface, STATION_ZONES);

	return { buildings, signs, npcs, stations, extraStations, fragments, lighthouses, blocked, surface };
};

export const getLayout = (segments: number) => {
	let hit = cache.get(segments);
	if (!hit) {
		hit = build(segments);
		cache.set(segments, hit);
	}
	return hit;
};
