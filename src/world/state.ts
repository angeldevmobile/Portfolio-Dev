import { create } from "zustand";

/*
 * World state shared by the 3D scene and the DOM overlay (the terminal,
 * prompts and buttons live outside the canvas).
 */

const DAY_KEY = "worldTime";
const SOUND_KEY = "worldSound";
const BEST_LAP_KEY = "trackBestLap";
const DRONE_KEY = "droneUnlocked";

/** Data fragments hidden in the world (layout.ts places them) */
export const FRAGMENT_COUNT = 10;

interface WorldState {
	/** The scene has rendered its first frames (the loading screen can offer "Explore") */
	ready: boolean;
	setReady: () => void;
	/** The visitor pressed "Explore": the loading screen is gone and sound may start */
	entered: boolean;
	enter: () => void;

	/** Sound on or off, as chosen by the visitor (on by default) */
	sound: boolean;
	setSound: (sound: boolean) => void;

	/** Day or night, as chosen by the visitor */
	day: boolean;
	setDay: (day: boolean) => void;

	/** Zones whose barrier has already dissolved */
	unlocked: Record<string, true>;
	unlock: (zoneId: string) => void;

	/** Terminal the explorer is standing next to (shows the "open" prompt) */
	nearTerminal: string | null;
	setNearTerminal: (zoneId: string | null) => void;

	/** Zones whose terminal has been opened: their constellation lights up */
	visited: Record<string, true>;

	/** Terminal currently open: camera goes cinematic, controls pause */
	openTerminal: string | null;
	setOpenTerminal: (zoneId: string | null) => void;

	/** Trails walked at least once, with where along them (m) the explorer first stepped on */
	explored: Record<string, number>;
	explore: (trailId: string, s: number) => void;

	/** Data fragments picked up (ten hidden off the path; all ten turn the robot gold) */
	fragments: Record<string, true>;
	collect: (id: string) => void;
	/** All fragments found once: the drone stays unlocked on later visits */
	droneUnlocked: boolean;

	/** Goals scored on the football pitch */
	goals: number;
	scoreGoal: () => void;

	/** Rover track: the explorer is on it, and the lap clock (performance.now() ms, null when stopped) */
	onTrack: boolean;
	setOnTrack: (on: boolean) => void;
	lapStart: number | null;
	startLap: (now: number) => void;
	stopLap: () => void;
	/** Times in seconds; the best one is kept between visits */
	lastLap: number | null;
	bestLap: number | null;
	/** Completed laps this visit (each one shows a toast) */
	laps: number;
	finishLap: (now: number) => void;

	/** Map view: the camera rises over the whole range, controls pause */
	overview: boolean;
	setOverview: (overview: boolean) => void;
}

export const useWorld = create<WorldState>((set) => ({
	ready: false,
	setReady: () => set((s) => (s.ready ? s : { ready: true })),
	entered: false,
	enter: () => set({ entered: true }),

	sound: typeof localStorage === "undefined" || localStorage.getItem(SOUND_KEY) !== "off",
	setSound: (sound) => {
		localStorage.setItem(SOUND_KEY, sound ? "on" : "off");
		set({ sound });
	},

	day: typeof localStorage !== "undefined" && localStorage.getItem(DAY_KEY) === "day",
	setDay: (day) => {
		localStorage.setItem(DAY_KEY, day ? "day" : "night");
		set({ day });
	},

	unlocked: {},
	unlock: (zoneId) => set((s) => (s.unlocked[zoneId] ? s : { unlocked: { ...s.unlocked, [zoneId]: true } })),

	nearTerminal: null,
	setNearTerminal: (zoneId) => set((s) => (s.nearTerminal === zoneId ? s : { nearTerminal: zoneId })),

	openTerminal: null,
	visited: {},
	setOpenTerminal: (zoneId) =>
		set((s) => ({
			openTerminal: zoneId,
			visited: zoneId && !s.visited[zoneId] ? { ...s.visited, [zoneId]: true } : s.visited,
		})),

	explored: {},
	explore: (trailId, at) => set((s) => (trailId in s.explored ? s : { explored: { ...s.explored, [trailId]: at } })),

	fragments: {},
	collect: (id) =>
		set((s) => {
			if (s.fragments[id]) return s;
			const fragments = { ...s.fragments, [id]: true as const };
			const all = Object.keys(fragments).length >= FRAGMENT_COUNT;
			if (all && !s.droneUnlocked) localStorage.setItem(DRONE_KEY, "1");
			return { fragments, droneUnlocked: s.droneUnlocked || all };
		}),
	droneUnlocked: typeof localStorage !== "undefined" && localStorage.getItem(DRONE_KEY) === "1",

	goals: 0,
	scoreGoal: () => set((s) => ({ goals: s.goals + 1 })),

	onTrack: false,
	setOnTrack: (onTrack) => set((s) => (s.onTrack === onTrack ? s : { onTrack })),
	lapStart: null,
	startLap: (now) => set({ lapStart: now }),
	stopLap: () => set((s) => (s.lapStart === null ? s : { lapStart: null })),
	lastLap: null,
	bestLap: (() => {
		const v = typeof localStorage === "undefined" ? NaN : Number(localStorage.getItem(BEST_LAP_KEY));
		return Number.isFinite(v) && v > 0 ? v : null;
	})(),
	laps: 0,
	// The clock goes straight on into the next lap
	finishLap: (now) =>
		set((s) => {
			if (s.lapStart === null) return { lapStart: now };
			const time = (now - s.lapStart) / 1000;
			const best = s.bestLap === null || time < s.bestLap;
			if (best) localStorage.setItem(BEST_LAP_KEY, time.toFixed(3));
			return { lapStart: now, lastLap: time, bestLap: best ? time : s.bestLap, laps: s.laps + 1 };
		}),

	overview: false,
	// Opening the map closes any terminal: the camera goes straight up from its shot
	setOverview: (overview) => set(overview ? { overview, openTerminal: null } : { overview }),
}));

/**
 * 0 = night, 1 = day, eased every frame towards the chosen mode. A plain
 * mutable value (not React state) because materials read it in useFrame.
 */
export const dayBlend = { value: useWorld.getState().day ? 1 : 0 };

/** Explorer input is ignored while reading a terminal or looking at the map */
export const isPaused = (s: Pick<WorldState, "openTerminal" | "overview">) => s.openTerminal !== null || s.overview;

/** 0 = exploring, 1 = map view, eased like dayBlend (thins the fog, widens fades) */
export const viewBlend = { value: 0 };
