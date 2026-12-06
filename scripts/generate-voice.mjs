#!/usr/bin/env node
/*
 * Generates the robot guide's voice lines with Gemini TTS, once, offline.
 *
 *   node scripts/generate-voice.mjs              generate missing clips
 *   node scripts/generate-voice.mjs --force      ask the API again for every clip
 *   node scripts/generate-voice.mjs --only=lake  just one line (both languages)
 *   node scripts/generate-voice.mjs --sample=Achird,Sulafat  the welcome line in other voices, to compare
 *   node scripts/generate-voice.mjs --effect-only  re-apply the robot effect to the cached raw audio
 *
 * Reads GEMINI_API_KEY from .env.local (never sent anywhere but Google's API,
 * never written into the site). Raw API audio is cached in scripts/.voice-cache
 * (git-ignored), so tweaking the effect does not spend requests. Output:
 * public/voice/<line>.<lang>.wav (mono, 16 kHz) and src/world/audio/voiceManifest.json
 * (durations, used to time the subtitles).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LINES = JSON.parse(readFileSync(join(ROOT, "src/world/audio/voiceLines.json"), "utf8"));
const CACHE = join(ROOT, "scripts/.voice-cache");
const OUT = join(ROOT, "public/voice");
const MANIFEST = join(ROOT, "src/world/audio/voiceManifest.json");

const args = process.argv.slice(2);
const force = args.includes("--force");
const effectOnly = args.includes("--effect-only");
const only = args.find((a) => a.startsWith("--only="))?.slice(7);
/** --sample=VoiceA,VoiceB: the welcome line in each voice, to compare (scripts/.voice-cache/samples) */
const samples = args.find((a) => a.startsWith("--sample="))?.slice(9).split(",");

const readEnv = (name) => {
	if (process.env[name]) return process.env[name];
	for (const file of [".env.local", ".env"]) {
		const path = join(ROOT, file);
		if (!existsSync(path)) continue;
		const m = readFileSync(path, "utf8").match(new RegExp(`^${name}=(.*)$`, "m"));
		if (m) return m[1].trim().replace(/^["']|["']$/g, "");
	}
	return undefined;
};

const MODEL = readEnv("GEMINI_TTS_MODEL") ?? "gemini-3.8-flash-tts";
const VOICE = readEnv("GEMINI_TTS_VOICE") ?? "Puck";
/*
 * Only the line itself goes to the model: style lead-ins ("say it like…")
 * slowed the speech right down and were sometimes read aloud. The voice
 * gives the character; the robot touch is added below.
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 16-bit PCM WAV → samples (first channel) and rate */
const readWav = (buf) => {
	let rate = 24000;
	let channels = 1;
	for (let at = 12; at + 8 <= buf.length; ) {
		const id = buf.toString("ascii", at, at + 4);
		const size = buf.readUInt32LE(at + 4);
		if (id === "fmt ") {
			channels = buf.readUInt16LE(at + 10);
			rate = buf.readUInt32LE(at + 12);
		} else if (id === "data") {
			const end = Math.min(buf.length, at + 8 + size);
			const n = Math.floor((end - at - 8) / (2 * channels));
			const pcm = new Int16Array(n);
			for (let i = 0; i < n; i++) pcm[i] = buf.readInt16LE(at + 8 + i * 2 * channels);
			return { pcm, rate };
		}
		at += 8 + size + (size & 1);
	}
	throw new Error("WAV without a data chunk");
};

/** One TTS request; returns { pcm: Int16Array, rate } */
const synthesize = async (key, text, lang, voice = VOICE) => {
	for (let attempt = 1; attempt <= 5; attempt++) {
		const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
			method: "POST",
			headers: { "x-goog-api-key": key, "content-type": "application/json" },
			body: JSON.stringify({
				contents: [{ parts: [{ text }] }],
				generationConfig: {
					responseModalities: ["AUDIO"],
					speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
				},
			}),
		});
		const json = await res.json();
		if (res.status === 429 || res.status >= 500) {
			// Free tier rate limits: wait as long as the API asks
			const hinted = json.error?.details?.find((d) => d.retryDelay)?.retryDelay;
			const wait = hinted ? parseFloat(hinted) * 1000 + 500 : attempt * 15000;
			console.log(`   rate limited (${res.status}), waiting ${Math.round(wait / 1000)} s…`);
			await sleep(wait);
			continue;
		}
		if (json.error) throw new Error(`${json.error.status}: ${json.error.message}`);
		const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
		if (!part) throw new Error("no audio in the response");
		const bytes = Buffer.from(part.inlineData.data, "base64");
		// Older models send raw 16-bit PCM ("audio/L16;rate=24000"), newer ones a whole WAV file
		if (bytes.toString("ascii", 0, 4) === "RIFF") return readWav(bytes);
		const rate = Number(part.inlineData.mimeType.match(/rate=(\d+)/)?.[1] ?? 24000);
		return { pcm: new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + (bytes.length & ~1))), rate };
	}
	throw new Error("still rate limited after 5 attempts");
};

/* ---------- Audio processing ---------- */

const toFloat = (pcm) => Float32Array.from(pcm, (v) => v / 32768);

/** Cuts leading/trailing silence, keeping a short pad */
const trim = (x, rate) => {
	const threshold = 0.01;
	let a = 0;
	let b = x.length - 1;
	while (a < b && Math.abs(x[a]) < threshold) a++;
	while (b > a && Math.abs(x[b]) < threshold) b--;
	const pad = Math.round(rate * 0.06);
	return x.slice(Math.max(0, a - pad), Math.min(x.length, b + pad));
};

/*
 * The robot touch, kept soft so the voice stays warm and the words clear:
 * a faint ring modulator under the dry voice (a slight electronic hum), a
 * short low feedback comb (a hint of a metal body, low enough not to ring
 * shrill) and a gentle low-pass that takes the edge off the highs.
 */
const robotize = (x, rate) => {
	const y = new Float32Array(x.length);
	const RING_HZ = 40;
	const RING_MIX = 0.15;
	for (let i = 0; i < x.length; i++) {
		const ring = Math.sin((2 * Math.PI * RING_HZ * i) / rate);
		y[i] = x[i] * (1 - RING_MIX + RING_MIX * ring);
	}
	const d = Math.round(rate * 0.011);
	const FEEDBACK = 0.15;
	for (let i = d; i < y.length; i++) y[i] += FEEDBACK * y[i - d];
	// One-pole low-pass at ~4.5 kHz
	const a = Math.exp((-2 * Math.PI * 4500) / rate);
	for (let i = 1; i < y.length; i++) y[i] = (1 - a) * y[i] + a * y[i - 1];
	return y;
};

/** Low-pass (windowed sinc) then linear resample */
const resample = (x, from, to) => {
	if (from === to) return x;
	const cutoff = (0.45 * Math.min(from, to)) / from;
	const taps = 31;
	const h = new Float32Array(taps);
	let sum = 0;
	for (let i = 0; i < taps; i++) {
		const n = i - (taps - 1) / 2;
		const sinc = n === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * n) / (Math.PI * n);
		const win = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (taps - 1));
		h[i] = sinc * win;
		sum += h[i];
	}
	const filtered = new Float32Array(x.length);
	for (let i = 0; i < x.length; i++) {
		let acc = 0;
		for (let k = 0; k < taps; k++) {
			const j = i + k - (taps - 1) / 2;
			if (j >= 0 && j < x.length) acc += x[j] * h[k];
		}
		filtered[i] = acc / sum;
	}
	const out = new Float32Array(Math.floor((x.length * to) / from));
	for (let i = 0; i < out.length; i++) {
		const p = (i * from) / to;
		const j = Math.floor(p);
		const f = p - j;
		out[i] = filtered[j] * (1 - f) + (filtered[Math.min(j + 1, x.length - 1)] ?? 0) * f;
	}
	return out;
};

/** Peak at -1 dBFS, with short fades so nothing clicks */
const finish = (x, rate) => {
	let peak = 0;
	for (const v of x) peak = Math.max(peak, Math.abs(v));
	const gain = peak > 0 ? 0.89 / peak : 1;
	const fade = Math.round(rate * 0.015);
	return x.map((v, i) => v * gain * Math.min(1, i / fade, (x.length - 1 - i) / fade));
};

const wav = (x, rate) => {
	const data = Buffer.alloc(x.length * 2);
	x.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
	const head = Buffer.alloc(44);
	head.write("RIFF", 0);
	head.writeUInt32LE(36 + data.length, 4);
	head.write("WAVE", 8);
	head.write("fmt ", 12);
	head.writeUInt32LE(16, 16);
	head.writeUInt16LE(1, 20);
	head.writeUInt16LE(1, 22);
	head.writeUInt32LE(rate, 24);
	head.writeUInt32LE(rate * 2, 28);
	head.writeUInt16LE(2, 32);
	head.writeUInt16LE(16, 34);
	head.write("data", 36);
	head.writeUInt32LE(data.length, 40);
	return Buffer.concat([head, data]);
};

/* ---------- Main ---------- */

const OUT_RATE = 16000;

const main = async () => {
	const key = effectOnly ? null : readEnv("GEMINI_API_KEY");
	if (!effectOnly && !key) {
		console.error("GEMINI_API_KEY is missing: add it to .env.local");
		process.exit(1);
	}
	mkdirSync(CACHE, { recursive: true });
	mkdirSync(OUT, { recursive: true });
	const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : { format: "wav", durations: {} };
	manifest.format = "wav";
	manifest.durations ??= {};

	const process16k = (cached) => {
		const bytes = Buffer.from(cached.data, "base64");
		const pcm = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length >> 1);
		return finish(resample(robotize(trim(toFloat(pcm), cached.rate), cached.rate), cached.rate, OUT_RATE), OUT_RATE);
	};

	if (samples) {
		const dir = join(CACHE, "samples");
		mkdirSync(dir, { recursive: true });
		for (const voice of samples) {
			for (const lang of ["es", "en"]) {
				const raw = join(dir, `welcome.${lang}.${voice}.json`);
				if (!existsSync(raw)) {
					console.log(`→ ${voice} ${lang}`);
					const { pcm, rate } = await synthesize(key, LINES.welcome[lang], lang, voice);
					writeFileSync(raw, JSON.stringify({ rate, data: Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength).toString("base64") }));
					await sleep(2500);
				}
				const out = join(dir, `welcome.${lang}.${voice}.wav`);
				writeFileSync(out, wav(process16k(JSON.parse(readFileSync(raw, "utf8"))), OUT_RATE));
				console.log(`   ${out}`);
			}
		}
		return;
	}

	console.log(`Model ${MODEL}, voice ${VOICE}`);
	for (const [id, texts] of Object.entries(LINES)) {
		if (only && id !== only) continue;
		for (const lang of ["es", "en"]) {
			const name = `${id}.${lang}`;
			const raw = join(CACHE, `${name}.json`);
			if (!effectOnly && (force || !existsSync(raw))) {
				console.log(`→ ${name}: "${texts[lang]}"`);
				// `speak` overrides the subtitle text where the model needs help with pronunciation
				const { pcm, rate } = await synthesize(key, texts.speak?.[lang] ?? texts[lang], lang);
				writeFileSync(raw, JSON.stringify({ rate, data: Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength).toString("base64") }));
				// Stay well under the free tier's requests per minute
				await sleep(2500);
			}
			if (!existsSync(raw)) {
				console.log(`   ${name}: no cached audio, skipped`);
				continue;
			}
			const x = process16k(JSON.parse(readFileSync(raw, "utf8")));
			writeFileSync(join(OUT, `${name}.wav`), wav(x, OUT_RATE));
			manifest.durations[name] = Math.round((x.length / OUT_RATE) * 100) / 100;
			console.log(`   ${name}.wav  ${manifest.durations[name]} s`);
		}
	}
	writeFileSync(MANIFEST, JSON.stringify(manifest, null, "\t") + "\n");
	console.log("Done.");
};

main().catch((e) => {
	console.error("✗", e.message);
	process.exit(1);
});
