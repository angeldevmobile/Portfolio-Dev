/*
 * Every sound in the world is synthesised here, in the browser: an
 * OfflineAudioContext renders it, and it comes out as a WAV blob URL for
 * Howler. Nothing to download, nothing to license.
 */

const RATE = 22050;

type Build = (ctx: OfflineAudioContext, out: AudioNode) => void;

/** Seeded random, so every visit hears the same night */
const rng = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const noiseBuffer = (ctx: BaseAudioContext, seconds: number, seed = 1) => {
	const rand = rng(seed);
	const buf = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
	const data = buf.getChannelData(0);
	for (let i = 0; i < data.length; i++) data[i] = rand() * 2 - 1;
	return buf;
};

const noise = (ctx: BaseAudioContext, seconds: number, seed?: number) => {
	const src = ctx.createBufferSource();
	src.buffer = noiseBuffer(ctx, seconds, seed);
	return src;
};

/** Smoothed random curve between lo and hi, for slow automation */
const wander = (rand: () => number, points: number, lo: number, hi: number) => {
	const curve = new Float32Array(points);
	let v = (lo + hi) / 2;
	for (let i = 0; i < points; i++) {
		v += (lo + rand() * (hi - lo) - v) * 0.5;
		curve[i] = v;
	}
	return curve;
};

/** Render `seconds` of audio; with `loop`, the tail is crossfaded into the head */
const render = async (seconds: number, build: Build, loop = 0) => {
	const ctx = new OfflineAudioContext(1, Math.ceil((seconds + loop) * RATE), RATE);
	const master = ctx.createGain();
	master.connect(ctx.destination);
	build(ctx, master);
	const buf = await ctx.startRendering();
	let data = buf.getChannelData(0);
	if (loop) {
		const n = Math.ceil(seconds * RATE);
		const fade = Math.ceil(loop * RATE);
		const out = data.slice(0, n);
		for (let i = 0; i < fade; i++) {
			const k = i / fade;
			out[i] = out[i] * Math.sqrt(k) + data[n + i] * Math.sqrt(1 - k);
		}
		data = out;
	}
	return wavUrl(data);
};

/** 16-bit mono PCM WAV */
const wavUrl = (data: Float32Array) => {
	const bytes = new ArrayBuffer(44 + data.length * 2);
	const v = new DataView(bytes);
	const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
	str(0, "RIFF");
	v.setUint32(4, 36 + data.length * 2, true);
	str(8, "WAVE");
	str(12, "fmt ");
	v.setUint32(16, 16, true);
	v.setUint16(20, 1, true);
	v.setUint16(22, 1, true);
	v.setUint32(24, RATE, true);
	v.setUint32(28, RATE * 2, true);
	v.setUint16(32, 2, true);
	v.setUint16(34, 16, true);
	str(36, "data");
	v.setUint32(40, data.length * 2, true);
	for (let i = 0; i < data.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 0x7fff, true);
	return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
};

/** Wind: filtered noise whose colour and loudness drift */
const wind = (ctx: OfflineAudioContext, out: AudioNode, seconds: number, cutoff: number, level: number, seed: number) => {
	const rand = rng(seed);
	const src = noise(ctx, seconds, seed);
	const filter = ctx.createBiquadFilter();
	filter.type = "lowpass";
	filter.Q.value = 0.7;
	filter.frequency.setValueCurveAtTime(wander(rand, 24, cutoff * 0.5, cutoff * 1.4), 0, seconds);
	const gain = ctx.createGain();
	gain.gain.setValueCurveAtTime(wander(rand, 24, level * 0.4, level), 0, seconds);
	src.connect(filter).connect(gain).connect(out);
	src.start();
};

const AMBIENT_SECONDS = 16;
const LOOP_FADE = 2;

/** Night: low wind and two crickets, one near, one far */
const nightAmbient = () =>
	render(
		AMBIENT_SECONDS,
		(ctx, out) => {
			const total = AMBIENT_SECONDS + LOOP_FADE;
			wind(ctx, out, total, 380, 0.5, 11);
			const rand = rng(7);
			for (const [freq, level, every] of [
				[4300, 0.05, 0.85],
				[3700, 0.022, 1.3],
			]) {
				const osc = ctx.createOscillator();
				osc.frequency.value = freq;
				const g = ctx.createGain();
				g.gain.value = 0;
				osc.connect(g).connect(out);
				osc.start();
				for (let t = rand() * every; t < total - 0.3; t += every * (0.7 + rand() * 0.6)) {
					// A chirp is three quick pulses
					for (let k = 0; k < 3; k++) {
						const s = t + k * 0.055;
						g.gain.setValueAtTime(0, s);
						g.gain.linearRampToValueAtTime(level, s + 0.008);
						g.gain.linearRampToValueAtTime(0, s + 0.035);
					}
				}
			}
		},
		LOOP_FADE,
	);

/** Day: brighter breeze and the odd bird */
const dayAmbient = () =>
	render(
		AMBIENT_SECONDS,
		(ctx, out) => {
			const total = AMBIENT_SECONDS + LOOP_FADE;
			wind(ctx, out, total, 900, 0.32, 23);
			const rand = rng(5);
			for (let t = 0.8; t < total - 1; t += 1.8 + rand() * 2.6) {
				const notes = 2 + Math.floor(rand() * 4);
				const base = 2400 + rand() * 1400;
				for (let k = 0; k < notes; k++) {
					const s = t + k * (0.09 + rand() * 0.05);
					const osc = ctx.createOscillator();
					const g = ctx.createGain();
					osc.frequency.setValueAtTime(base * (0.9 + rand() * 0.2), s);
					osc.frequency.exponentialRampToValueAtTime(base * (1.25 + rand() * 0.3), s + 0.07);
					g.gain.setValueAtTime(0, s);
					g.gain.linearRampToValueAtTime(0.045, s + 0.01);
					g.gain.exponentialRampToValueAtTime(0.0005, s + 0.08);
					osc.connect(g).connect(out);
					osc.start(s);
					osc.stop(s + 0.1);
				}
			}
		},
		LOOP_FADE,
	);

/** Simple echo: a delay feeding back into itself */
const echo = (ctx: OfflineAudioContext, out: AudioNode, time: number, feedback: number) => {
	const input = ctx.createGain();
	const delay = ctx.createDelay(1);
	delay.delayTime.value = time;
	const fb = ctx.createGain();
	fb.gain.value = feedback;
	input.connect(out);
	input.connect(delay);
	delay.connect(fb).connect(delay);
	delay.connect(out);
	return input;
};

const tone = (ctx: OfflineAudioContext, out: AudioNode, type: OscillatorType, freq: number, start: number, length: number, level: number) => {
	const osc = ctx.createOscillator();
	osc.type = type;
	osc.frequency.value = freq;
	const g = ctx.createGain();
	g.gain.setValueAtTime(0, start);
	g.gain.linearRampToValueAtTime(level, start + 0.01);
	g.gain.exponentialRampToValueAtTime(0.0001, start + length);
	osc.connect(g).connect(out);
	osc.start(start);
	osc.stop(start + length + 0.05);
	return osc;
};

/** Barrier dissolving: a rising shimmer over a whoosh */
const unlock = () =>
	render(3, (ctx, out) => {
		const wet = echo(ctx, out, 0.18, 0.35);
		[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
			tone(ctx, wet, "triangle", f, 0.1 + i * 0.09, 1.4, 0.12);
			tone(ctx, wet, "sine", f * 2, 0.1 + i * 0.09, 0.8, 0.04);
		});
		const src = noise(ctx, 2, 3);
		const f = ctx.createBiquadFilter();
		f.type = "bandpass";
		f.Q.value = 1.2;
		f.frequency.setValueAtTime(400, 0);
		f.frequency.exponentialRampToValueAtTime(5000, 1.6);
		const g = ctx.createGain();
		g.gain.setValueAtTime(0, 0);
		g.gain.linearRampToValueAtTime(0.25, 0.5);
		g.gain.linearRampToValueAtTime(0, 1.8);
		src.connect(f).connect(g).connect(out);
		src.start();
	});

/** Terminal opening / closing: two digital blips, up or down */
const blip = (up: boolean) =>
	render(0.6, (ctx, out) => {
		const wet = echo(ctx, out, 0.09, 0.25);
		const [a, b] = up ? [660, 990] : [990, 560];
		tone(ctx, wet, "square", a, 0.0, 0.12, 0.05);
		tone(ctx, wet, "square", b, 0.08, 0.2, 0.05);
		tone(ctx, wet, "sine", b * 2, 0.08, 0.25, 0.05);
	});

/** A constellation lighting up: a soft bell */
const chime = () =>
	render(3.2, (ctx, out) => {
		const wet = echo(ctx, out, 0.32, 0.4);
		for (const [ratio, level, length] of [
			[1, 0.16, 2.6],
			[2.76, 0.06, 1.4],
			[5.4, 0.03, 0.7],
		]) {
			tone(ctx, wet, "sine", 1046.5 * ratio, 0, length, level);
			tone(ctx, wet, "sine", 1568 * ratio, 0.22, length, level * 0.7);
		}
	});

/** Rover motor: a one-second loop (whole-number frequencies, so it loops clean) */
const engine = () =>
	render(1, (ctx, out) => {
		const f = ctx.createBiquadFilter();
		f.type = "lowpass";
		f.frequency.value = 420;
		f.connect(out);
		for (const [type, freq, level] of [
			["sawtooth", 55, 0.22],
			["square", 110, 0.08],
			["sine", 27, 0.3],
		] as const) {
			const osc = ctx.createOscillator();
			osc.type = type;
			osc.frequency.value = freq;
			const g = ctx.createGain();
			g.gain.value = level;
			osc.connect(g).connect(f);
			osc.start();
		}
		// A little flutter, 4 times a second
		const lfo = ctx.createOscillator();
		lfo.frequency.value = 4;
		const depth = ctx.createGain();
		depth.gain.value = 120;
		lfo.connect(depth).connect(f.frequency);
		lfo.start();
	});

export type SoundName = "night" | "day" | "unlock" | "open" | "close" | "chime" | "engine";

export const synthesizeAll = async (): Promise<Record<SoundName, string>> => {
	const [night, day, unlockUrl, open, close, chimeUrl, engineUrl] = await Promise.all([
		nightAmbient(),
		dayAmbient(),
		unlock(),
		blip(true),
		blip(false),
		chime(),
		engine(),
	]);
	return { night, day, unlock: unlockUrl, open, close, chime: chimeUrl, engine: engineUrl };
};
