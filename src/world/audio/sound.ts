import { Howl, Howler } from "howler";
import { synthesizeAll, type GreetName, type SoundName } from "./synth";

/*
 * Howler side of the world's sound: the synthesised clips become Howls.
 * Ambient beds and the motor loop forever at a volume the scene drives;
 * the rest are one-shots.
 */

const LOOPS: SoundName[] = ["night", "day", "engine"];
const ONE_SHOT_VOLUME: Partial<Record<SoundName, number>> = { unlock: 0.7, open: 0.5, close: 0.4, chime: 0.55, pickup: 0.6, fanfare: 0.7, goal: 0.75, lapGo: 0.5, lap: 0.6 };

let howls: Partial<Record<SoundName, Howl>> = {};
let urls: string[] = [];
let loading: Promise<void> | null = null;
let generation = 0;

export const soundsLoaded = () => !!howls.night;

/** Synthesise and start the loops (silent until the scene raises them). Safe to call twice. */
export const loadSounds = () => {
	if (loading) return loading;
	const mine = ++generation;
	loading = synthesizeAll().then((made) => {
		// Unloaded while we were rendering: throw the result away
		if (mine !== generation) {
			Object.values(made).forEach((u) => URL.revokeObjectURL(u));
			return;
		}
		urls = Object.values(made);
		const next: Partial<Record<SoundName, Howl>> = {};
		for (const [name, src] of Object.entries(made) as [SoundName, string][]) {
			const loop = LOOPS.includes(name);
			next[name] = new Howl({ src: [src], format: ["wav"], loop, volume: loop ? 0 : (ONE_SHOT_VOLUME[name] ?? 0.5) });
			if (loop) next[name]!.play();
		}
		howls = next;
	});
	return loading;
};

export const unloadSounds = () => {
	generation++;
	Object.values(howls).forEach((h) => h.unload());
	urls.forEach((u) => URL.revokeObjectURL(u));
	howls = {};
	urls = [];
	for (const k of Object.keys(lastVolume)) delete lastVolume[k as SoundName];
	for (const k of Object.keys(lastRate)) delete lastRate[k as SoundName];
	loading = null;
};

export const playSound = (name: SoundName) => {
	howls[name]?.play();
};

const GREETS: GreetName[] = ["greet0", "greet1", "greet2", "greet3"];
const GREET_RANGE = 16;
const GREET_GAP_MS = 1400;
let lastGreet = 0;
/**
 * A robot says hello, `distance` metres from the explorer: quieter further
 * away, and never two on top of each other.
 */
export const greet = (seed: number, distance: number) => {
	const now = performance.now();
	if (now - lastGreet < GREET_GAP_MS || distance > GREET_RANGE) return;
	const h = howls[GREETS[Math.abs(Math.floor(seed)) % GREETS.length]];
	if (!h) return;
	lastGreet = now;
	const id = h.play();
	h.volume(0.55 * (1 - distance / GREET_RANGE) ** 1.5 + 0.05, id);
	// A slightly different pitch per robot
	h.rate(0.92 + ((seed * 7.3) % 1) * 0.2, id);
};

const lastVolume: Partial<Record<SoundName, number>> = {};
/** Set a loop's volume (skips tiny changes, it's called every frame) */
export const setLoopVolume = (name: SoundName, volume: number) => {
	const h = howls[name];
	if (!h || Math.abs((lastVolume[name] ?? -1) - volume) < 0.004) return;
	lastVolume[name] = volume;
	h.volume(volume);
};

const lastRate: Partial<Record<SoundName, number>> = {};
export const setLoopRate = (name: SoundName, rate: number) => {
	const h = howls[name];
	if (!h || Math.abs((lastRate[name] ?? -1) - rate) < 0.01) return;
	lastRate[name] = rate;
	h.rate(rate);
};

export const setMuted = (muted: boolean) => Howler.mute(muted);
