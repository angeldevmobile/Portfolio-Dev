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

/*
 * Drone rotors: a buzzy blade-pass tone (90 Hz and its overtones through a
 * band-pass) beating at 30 Hz, over a soft low hum. Whole-number
 * frequencies in a one-second clip, so it loops without a seam.
 */
const rotor = () =>
	render(1, (ctx, out) => {
		const bp = ctx.createBiquadFilter();
		bp.type = "bandpass";
		bp.frequency.value = 520;
		bp.Q.value = 0.9;
		const beat = ctx.createGain();
		beat.gain.value = 0.6;
		bp.connect(beat).connect(out);
		for (const [type, freq, level] of [
			["sawtooth", 90, 0.24],
			["sawtooth", 91, 0.16],
			["square", 180, 0.05],
		] as const) {
			const osc = ctx.createOscillator();
			osc.type = type;
			osc.frequency.value = freq;
			const g = ctx.createGain();
			g.gain.value = level;
			osc.connect(g).connect(bp);
			osc.start();
		}
		const lfo = ctx.createOscillator();
		lfo.frequency.value = 30;
		const depth = ctx.createGain();
		depth.gain.value = 0.35;
		lfo.connect(depth).connect(beat.gain);
		lfo.start();
		const hum = ctx.createOscillator();
		hum.frequency.value = 45;
		const hg = ctx.createGain();
		hg.gain.value = 0.18;
		hum.connect(hg).connect(out);
		hum.start();
	});

/*
 * Robot greetings: original electronic "voices", little syllables made of a
 * buzzy source shaped by two moving formants (a vowel glide, "oo" → "ee"),
 * with a pitch that rises at the end like a friendly "hi!".
 */
interface Syllable {
	/** Start, length (s) */
	at: number;
	len: number;
	/** Pitch from → to (Hz) */
	f0: [number, number];
	/** Vowel glide: 0 = "oo", 0.5 = "ah", 1 = "ee" */
	vowel: [number, number];
}
const VOWELS = (v: number): [number, number] =>
	// Formant 1 and 2 frequencies, interpolated oo (300, 870) → ah (750, 1200) → ee (290, 2300)
	v < 0.5
		? [300 + (750 - 300) * (v / 0.5), 870 + (1200 - 870) * (v / 0.5)]
		: [750 + (290 - 750) * ((v - 0.5) / 0.5), 1200 + (2300 - 1200) * ((v - 0.5) / 0.5)];

const babble = (syllables: Syllable[], seed: number) =>
	render(syllables.reduce((m, s) => Math.max(m, s.at + s.len), 0) + 0.35, (ctx, out) => {
		const rand = rng(seed);
		const wet = echo(ctx, out, 0.07, 0.18);
		for (const s of syllables) {
			const end = s.at + s.len;
			const src = ctx.createOscillator();
			src.type = "sawtooth";
			src.frequency.setValueAtTime(s.f0[0], s.at);
			src.frequency.exponentialRampToValueAtTime(s.f0[1], end);
			// A little warble, like a small motor in the voice box
			const vib = ctx.createOscillator();
			vib.frequency.value = 7 + rand() * 4;
			const vibDepth = ctx.createGain();
			vibDepth.gain.value = s.f0[0] * 0.035;
			vib.connect(vibDepth).connect(src.frequency);

			const env = ctx.createGain();
			env.gain.setValueAtTime(0, s.at);
			env.gain.linearRampToValueAtTime(0.5, s.at + 0.025);
			env.gain.setValueAtTime(0.5, end - 0.06);
			env.gain.linearRampToValueAtTime(0, end);
			src.connect(env);

			const [a1, a2] = VOWELS(s.vowel[0]);
			const [b1, b2] = VOWELS(s.vowel[1]);
			for (const [from, to, level] of [
				[a1, b1, 1],
				[a2, b2, 0.6],
			]) {
				const f = ctx.createBiquadFilter();
				f.type = "bandpass";
				f.Q.value = 7;
				f.frequency.setValueAtTime(from, s.at);
				f.frequency.linearRampToValueAtTime(to, end);
				const g = ctx.createGain();
				g.gain.value = level * 0.55;
				env.connect(f).connect(g).connect(wet);
			}
			// A clean electronic overtone on top
			const beep = ctx.createOscillator();
			beep.frequency.setValueAtTime(s.f0[0] * 2, s.at);
			beep.frequency.exponentialRampToValueAtTime(s.f0[1] * 2, end);
			const bg = ctx.createGain();
			bg.gain.setValueAtTime(0, s.at);
			bg.gain.linearRampToValueAtTime(0.035, s.at + 0.02);
			bg.gain.linearRampToValueAtTime(0, end);
			beep.connect(bg).connect(wet);
			for (const o of [src, vib, beep]) {
				o.start(s.at);
				o.stop(end + 0.02);
			}
		}
	});

/** Four greetings, so a crowd doesn't all say the same thing */
const greetings = () =>
	Promise.all([
		// "u-iii!": low then a rising bright syllable
		babble(
			[
				{ at: 0, len: 0.16, f0: [420, 470], vowel: [0, 0.2] },
				{ at: 0.2, len: 0.32, f0: [520, 880], vowel: [0.3, 1] },
			],
			1,
		),
		// "ah-ooh?": curious, up at the end
		babble(
			[
				{ at: 0, len: 0.2, f0: [600, 520], vowel: [0.5, 0.4] },
				{ at: 0.24, len: 0.34, f0: [480, 760], vowel: [0.1, 0.05] },
			],
			2,
		),
		// "hi-hi-iii!": three quick happy syllables
		babble(
			[
				{ at: 0, len: 0.1, f0: [700, 760], vowel: [0.8, 1] },
				{ at: 0.13, len: 0.1, f0: [760, 820], vowel: [0.8, 1] },
				{ at: 0.27, len: 0.3, f0: [820, 1150], vowel: [0.6, 1] },
			],
			3,
		),
		// "oh!": a single surprised, then pleased, glide
		babble([{ at: 0, len: 0.42, f0: [380, 640], vowel: [0.05, 0.75] }], 4),
	]);

/** Picking up a data fragment: a quick sparkling run */
const pickup = () =>
	render(1.4, (ctx, out) => {
		const wet = echo(ctx, out, 0.11, 0.35);
		[1318.5, 1568, 1975.5, 2637].forEach((f, i) => {
			tone(ctx, wet, "sine", f, i * 0.055, 0.5, 0.1);
			tone(ctx, wet, "triangle", f * 1.5, i * 0.055, 0.25, 0.025);
		});
	});

/** All ten fragments: a short bright fanfare */
const fanfare = () =>
	render(3.4, (ctx, out) => {
		const wet = echo(ctx, out, 0.2, 0.4);
		const notes: [number, number, number][] = [
			[523.25, 0, 0.25],
			[659.25, 0.16, 0.25],
			[783.99, 0.32, 0.25],
			[1046.5, 0.5, 1.6],
		];
		for (const [f, at, len] of notes) {
			tone(ctx, wet, "triangle", f, at, len, 0.14);
			tone(ctx, wet, "sine", f * 2, at, len * 0.7, 0.05);
		}
		[1318.5, 1568].forEach((f) => tone(ctx, wet, "sine", f, 0.5, 1.8, 0.06));
	});

/** A goal: a stadium horn over a swell of (synthetic) cheering */
const goalSound = () =>
	render(3, (ctx, out) => {
		const wet = echo(ctx, out, 0.16, 0.3);
		// Horn: two detuned saws through a low-pass, a fifth apart
		for (const [f, at] of [
			[233.08, 0],
			[349.23, 0],
			[233.08, 0.55],
			[349.23, 0.55],
		] as const) {
			for (const detune of [-6, 6]) {
				const osc = ctx.createOscillator();
				osc.type = "sawtooth";
				osc.frequency.value = f;
				osc.detune.value = detune;
				const lp = ctx.createBiquadFilter();
				lp.type = "lowpass";
				lp.frequency.value = 1400;
				const g = ctx.createGain();
				const len = at ? 0.9 : 0.4;
				g.gain.setValueAtTime(0, at);
				g.gain.linearRampToValueAtTime(0.05, at + 0.04);
				g.gain.setValueAtTime(0.05, at + len - 0.1);
				g.gain.linearRampToValueAtTime(0, at + len);
				osc.connect(lp).connect(g).connect(wet);
				osc.start(at);
				osc.stop(at + len + 0.05);
			}
		}
		// Cheering: band-passed noise that swells and fades, with a flutter
		const crowd = noise(ctx, 3, 9);
		const bp = ctx.createBiquadFilter();
		bp.type = "bandpass";
		bp.frequency.value = 1100;
		bp.Q.value = 0.6;
		const g = ctx.createGain();
		g.gain.setValueAtTime(0, 0);
		g.gain.linearRampToValueAtTime(0.32, 0.5);
		g.gain.linearRampToValueAtTime(0.22, 1.6);
		g.gain.linearRampToValueAtTime(0, 2.9);
		const flutter = ctx.createOscillator();
		flutter.frequency.value = 6;
		const depth = ctx.createGain();
		depth.gain.value = 0.06;
		flutter.connect(depth).connect(g.gain);
		crowd.connect(bp).connect(g).connect(out);
		crowd.start();
		flutter.start();
	});

/*
 * Robot small talk: the same voice box as the greetings, lower and softer,
 * in phrases with a tune of their own (a question rises, a statement falls).
 */
const chatter = () =>
	Promise.all([
		// "ba-di-dee?" a question
		babble(
			[
				{ at: 0, len: 0.09, f0: [420, 450], vowel: [0.5, 0.3] },
				{ at: 0.12, len: 0.09, f0: [450, 430], vowel: [0.2, 0.6] },
				{ at: 0.25, len: 0.24, f0: [440, 720], vowel: [0.5, 1] },
			],
			11,
		),
		// "da-du-doh." a statement
		babble(
			[
				{ at: 0, len: 0.1, f0: [520, 500], vowel: [0.6, 0.5] },
				{ at: 0.13, len: 0.1, f0: [500, 460], vowel: [0.3, 0.2] },
				{ at: 0.27, len: 0.26, f0: [460, 320], vowel: [0.5, 0.1] },
			],
			12,
		),
		// "he-he-he-he" a giggle
		babble(
			[0, 1, 2, 3].map((i) => ({ at: i * 0.11, len: 0.075, f0: [640 - i * 30, 600 - i * 30] as [number, number], vowel: [0.95, 0.85] as [number, number] })),
			13,
		),
		// "hmm… eh?" thinking, then curious
		babble(
			[
				{ at: 0, len: 0.34, f0: [300, 330], vowel: [0.05, 0.12] },
				{ at: 0.42, len: 0.16, f0: [420, 600], vowel: [0.6, 0.9] },
			],
			14,
		),
		// "wee-oo!" impressed
		babble(
			[
				{ at: 0, len: 0.18, f0: [600, 920], vowel: [0.9, 1] },
				{ at: 0.2, len: 0.26, f0: [900, 480], vowel: [0.3, 0.05] },
			],
			15,
		),
		// A longer ramble
		babble(
			[
				{ at: 0, len: 0.08, f0: [480, 500], vowel: [0.5, 0.7] },
				{ at: 0.1, len: 0.08, f0: [520, 470], vowel: [0.9, 0.4] },
				{ at: 0.2, len: 0.1, f0: [470, 540], vowel: [0.2, 0.6] },
				{ at: 0.33, len: 0.08, f0: [540, 500], vowel: [0.7, 0.9] },
				{ at: 0.44, len: 0.2, f0: [500, 420], vowel: [0.5, 0.2] },
			],
			16,
		),
	]);

/** The data lake: water lapping at the shore in slow swells, now and then a bubble */
const lakeAmbient = () =>
	render(
		AMBIENT_SECONDS,
		(ctx, out) => {
			const rand = rng(21);
			const total = AMBIENT_SECONDS + LOOP_FADE;
			const src = noise(ctx, total, 21);
			const bp = ctx.createBiquadFilter();
			bp.type = "bandpass";
			bp.Q.value = 0.8;
			bp.frequency.setValueCurveAtTime(wander(rand, 30, 380, 900), 0, total);
			const g = ctx.createGain();
			// Waves: a swell every couple of seconds
			const swells = new Float32Array(200);
			for (let i = 0; i < swells.length; i++) {
				const t = (i / swells.length) * total;
				swells[i] = 0.05 + 0.2 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + Math.sin(t * 0.7) * 1.5), 2);
			}
			g.gain.setValueCurveAtTime(swells, 0, total);
			src.connect(bp).connect(g).connect(out);
			src.start();
			// Bubbles: tiny rising sine blips
			for (let i = 0; i < 9; i++) {
				const at = rand() * AMBIENT_SECONDS;
				const osc = ctx.createOscillator();
				const f0 = 500 + rand() * 500;
				osc.frequency.setValueAtTime(f0, at);
				osc.frequency.exponentialRampToValueAtTime(f0 * 2.2, at + 0.07);
				const bg = ctx.createGain();
				bg.gain.setValueAtTime(0, at);
				bg.gain.linearRampToValueAtTime(0.05, at + 0.01);
				bg.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
				osc.connect(bg).connect(out);
				osc.start(at);
				osc.stop(at + 0.12);
			}
		},
		LOOP_FADE,
	);

/** The AI core: a deep electric hum that breathes, with data chirps flickering over it */
const coreAmbient = () =>
	render(
		AMBIENT_SECONDS,
		(ctx, out) => {
			const rand = rng(31);
			const total = AMBIENT_SECONDS + LOOP_FADE;
			const lp = ctx.createBiquadFilter();
			lp.type = "lowpass";
			lp.frequency.value = 700;
			const hum = ctx.createGain();
			hum.gain.setValueCurveAtTime(wander(rand, 20, 0.6, 1), 0, total);
			hum.connect(lp).connect(out);
			for (const [type, f, level] of [
				["sine", 55, 0.2],
				["sawtooth", 110, 0.035],
				["sine", 165, 0.05],
				["triangle", 220.5, 0.025],
			] as const) {
				const osc = ctx.createOscillator();
				osc.type = type;
				osc.frequency.value = f;
				const g = ctx.createGain();
				g.gain.value = level;
				osc.connect(g).connect(hum);
				osc.start();
			}
			// Data: quick high blips in little bursts
			for (let i = 0; i < 14; i++) {
				const at = rand() * AMBIENT_SECONDS;
				const n = 2 + Math.floor(rand() * 4);
				const base = 1400 + rand() * 1800;
				for (let k = 0; k < n; k++) tone(ctx, out, "sine", base * (1 + (rand() - 0.5) * 0.5), at + k * 0.06, 0.05, 0.018);
			}
		},
		LOOP_FADE,
	);

/** High up: a fuller wind that whistles through the gaps, in gusts */
const summitWind = () =>
	render(
		AMBIENT_SECONDS,
		(ctx, out) => {
			const rand = rng(41);
			const total = AMBIENT_SECONDS + LOOP_FADE;
			wind(ctx, out, total, 900, 0.32, 41);
			// The whistle: narrow band of noise sliding about
			const src = noise(ctx, total, 42);
			const bp = ctx.createBiquadFilter();
			bp.type = "bandpass";
			bp.Q.value = 9;
			bp.frequency.setValueCurveAtTime(wander(rand, 26, 500, 1300), 0, total);
			const g = ctx.createGain();
			g.gain.setValueCurveAtTime(wander(rand, 26, 0, 0.5), 0, total);
			src.connect(bp).connect(g).connect(out);
			src.start();
		},
		LOOP_FADE,
	);

/** Crossing the start line: the clock is running (a race-light "go" blip) */
const lapGo = () =>
	render(0.8, (ctx, out) => {
		const wet = echo(ctx, out, 0.09, 0.25);
		tone(ctx, wet, "square", 880, 0, 0.09, 0.035);
		tone(ctx, wet, "square", 1760, 0.12, 0.28, 0.04);
		tone(ctx, wet, "sine", 1760, 0.12, 0.4, 0.06);
	});

/** A lap completed: ding-ding on the line */
const lapDone = () =>
	render(1.6, (ctx, out) => {
		const wet = echo(ctx, out, 0.12, 0.35);
		[
			[1174.66, 0],
			[1567.98, 0.14],
		].forEach(([f, at]) => {
			tone(ctx, wet, "triangle", f, at, 0.6, 0.12);
			tone(ctx, wet, "sine", f * 2, at, 0.35, 0.04);
		});
	});

export type GreetName = "greet0" | "greet1" | "greet2" | "greet3";
export type ChatterName = "chat0" | "chat1" | "chat2" | "chat3" | "chat4" | "chat5";
export type BedName = "lakeBed" | "coreBed" | "windBed";
export type SoundName = "night" | "day" | "unlock" | "open" | "close" | "chime" | "engine" | "rotor" | "pickup" | "fanfare" | "goal" | "lapGo" | "lap" | GreetName | ChatterName | BedName;

export const synthesizeAll = async (): Promise<Record<SoundName, string>> => {
	const [night, day, unlockUrl, open, close, chimeUrl, engineUrl, rotorUrl, pickupUrl, fanfareUrl, greets, goalUrl, lapGoUrl, lapUrl, chats, lakeBed, coreBed, windBed] = await Promise.all([
		nightAmbient(),
		dayAmbient(),
		unlock(),
		blip(true),
		blip(false),
		chime(),
		engine(),
		rotor(),
		pickup(),
		fanfare(),
		greetings(),
		goalSound(),
		lapGo(),
		lapDone(),
		chatter(),
		lakeAmbient(),
		coreAmbient(),
		summitWind(),
	]);
	return {
		night,
		day,
		unlock: unlockUrl,
		open,
		close,
		chime: chimeUrl,
		engine: engineUrl,
		rotor: rotorUrl,
		pickup: pickupUrl,
		fanfare: fanfareUrl,
		goal: goalUrl,
		lapGo: lapGoUrl,
		lap: lapUrl,
		lakeBed,
		coreBed,
		windBed,
		...(Object.fromEntries(chats.map((u, i) => [`chat${i}`, u])) as Record<ChatterName, string>),
		greet0: greets[0],
		greet1: greets[1],
		greet2: greets[2],
		greet3: greets[3],
	};
};
