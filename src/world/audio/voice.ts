import { Howl } from "howler";
import { create } from "zustand";
import type { Lang } from "../../data/types";
import LINES from "./voiceLines.json";
import MANIFEST from "./voiceManifest.json";
import { useWorld } from "../state";

/*
 * The robot guide's voice: short pregenerated clips (scripts/generate-voice.mjs)
 * with a subtitle for each. One line at a time, each said at most once per
 * visit. With the sound off, or before the clips exist, the subtitle still
 * shows for as long as the line would last.
 */

export type VoiceId = keyof typeof LINES;
export const voiceText = (id: VoiceId, lang: Lang) => LINES[id][lang];

const durations: Record<string, number> = MANIFEST.durations;
/** Seconds the subtitle stays: the clip's length, or a reading-time estimate */
const lengthOf = (id: VoiceId, lang: Lang) => durations[`${id}.${lang}`] ?? 0.9 + voiceText(id, lang).length * 0.06;

interface Caption {
	id: VoiceId;
	/** Bumps on every line, so the same id twice still re-animates */
	n: number;
}
export const useVoice = create<{ caption: Caption | null }>(() => ({ caption: null }));

/** Set by the subtitle component, which lives inside the language provider */
let lang: Lang = "es";
export const setVoiceLang = (l: Lang) => (lang = l);

const said = new Set<VoiceId>();
const queue: { id: VoiceId; at: number }[] = [];
let speaking = false;
let counter = 0;
let howl: Howl | null = null;
let timer = 0;

/** True while a line plays: the ambient sound ducks under it */
export const voiceSpeaking = () => speaking;

/** Queued lines older than this are dropped (the moment has passed) */
const STALE_MS = 9000;
/** Silence between two lines */
const GAP_MS = 450;

const finish = () => {
	window.clearTimeout(timer);
	howl?.unload();
	howl = null;
	speaking = false;
	useVoice.setState({ caption: null });
	timer = window.setTimeout(next, GAP_MS);
};

const next = () => {
	if (speaking) return;
	const now = performance.now();
	while (queue.length && now - queue[0].at > STALE_MS) queue.shift();
	const item = queue.shift();
	if (!item) return;
	const { id } = item;
	speaking = true;
	useVoice.setState({ caption: { id, n: ++counter } });

	// Fallback end in case the clip is missing, blocked or the sound is off
	const seconds = lengthOf(id, lang);
	window.clearTimeout(timer);
	timer = window.setTimeout(finish, (seconds + 0.6) * 1000);
	if (!useWorld.getState().sound || !(`${id}.${lang}` in durations)) return;
	howl = new Howl({
		src: [`/voice/${id}.${lang}.${MANIFEST.format}`],
		format: [MANIFEST.format],
		volume: 0.95,
		onend: finish,
		onloaderror: () => undefined,
		onplayerror: () => undefined,
	});
	howl.play();
};

/** Says a line, unless it has been said already; `delay` lets other sounds go first */
export const say = (id: VoiceId, delay = 0) => {
	if (said.has(id)) return;
	said.add(id);
	const push = () => {
		queue.push({ id, at: performance.now() });
		next();
	};
	if (delay > 0) window.setTimeout(push, delay);
	else push();
};

/** Stops everything (world unmounted); lines may be said again on the next visit */
export const resetVoice = () => {
	window.clearTimeout(timer);
	howl?.unload();
	howl = null;
	speaking = false;
	queue.length = 0;
	said.clear();
	useVoice.setState({ caption: null });
};
