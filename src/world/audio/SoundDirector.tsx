import React, { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Followable } from "../CameraRig";
import type { Explorer } from "../Scene";
import { dayBlend, useWorld } from "../state";
import { voiceSpeaking } from "./voice";
import { loadSounds, playSound, setLoopRate, setLoopVolume, setMuted, soundsLoaded, unloadSounds } from "./sound";
import { LAKE } from "../lib/lake";
import { CLEARINGS } from "../lib/trails";
import { LOOKOUT } from "../lib/lookout";

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** Places with a sound of their own, louder the closer the explorer is */
const LAKE_LEVEL = 0.85;
const CORE_LEVEL = 0.26;
const WIND_LEVEL = 0.5;

/*
 * Ties the sound to the world: ambient night/day beds that crossfade with
 * the light, the rover's motor and the drone's rotors following their speed, and one-shots for
 * barriers, terminals and constellations. Sound starts only after the
 * visitor presses "Explore" (a click, so the browser allows it).
 */

const NIGHT_LEVEL = 0.55;
const DAY_LEVEL = 0.5;
const CHIME_DELAY_MS = 900;

interface Props {
	follow: React.RefObject<Followable | null>;
	explorer: Explorer;
}

const SoundDirector: React.FC<Props> = ({ follow, explorer }) => {
	const driving = explorer === "rover";
	const flying = explorer === "drone";
	const last = useRef(new THREE.Vector3());
	const climb = useRef(0);
	const speed = useRef(0);
	const duck = useRef(1);

	// Load once the visitor has entered; mute follows the toggle and the tab
	useEffect(() => {
		const sync = () => {
			const { entered, sound } = useWorld.getState();
			if (entered && sound) loadSounds();
			setMuted(!sound || document.hidden);
		};
		sync();
		const unsub = useWorld.subscribe((s, prev) => {
			if (s.entered !== prev.entered || s.sound !== prev.sound) sync();
		});
		document.addEventListener("visibilitychange", sync);
		return () => {
			unsub();
			document.removeEventListener("visibilitychange", sync);
			unloadSounds();
		};
	}, []);

	// One-shots for what happens in the world
	useEffect(() => {
		const timers: number[] = [];
		const unsub = useWorld.subscribe((s, prev) => {
			if (Object.keys(s.unlocked).some((id) => !prev.unlocked[id])) playSound("unlock");
			if (s.openTerminal && !prev.openTerminal) playSound("open");
			if (!s.openTerminal && prev.openTerminal) playSound("close");
			if (Object.keys(s.visited).some((id) => !prev.visited[id])) {
				timers.push(window.setTimeout(() => playSound("chime"), CHIME_DELAY_MS));
			}
		});
		return () => {
			unsub();
			timers.forEach(clearTimeout);
		};
	}, []);

	useFrame((_, delta) => {
		const p = follow.current?.currPos;
		if (p && delta > 0) {
			const v = Math.hypot(p.x - last.current.x, p.z - last.current.z) / delta;
			// Ignore teleports (explorer swap) and smooth the rest
			if (v < 60) speed.current += (v - speed.current) * (1 - Math.exp(-delta * 6));
			const vy = (p.y - last.current.y) / delta;
			if (Math.abs(vy) < 60) climb.current += (vy - climb.current) * (1 - Math.exp(-delta * 6));
			last.current.copy(p);
		}
		if (!soundsLoaded()) return;

		// Quieter beds while reading a terminal or while the guide speaks
		const target = (useWorld.getState().openTerminal ? 0.45 : 1) * (voiceSpeaking() ? 0.55 : 1);
		duck.current += (target - duck.current) * (1 - Math.exp(-delta * 3));
		const t = dayBlend.value;
		setLoopVolume("night", NIGHT_LEVEL * (1 - t) * duck.current);
		setLoopVolume("day", DAY_LEVEL * t * duck.current);

		// Water at the lake, the hum of the AI core, wind on the lookout's summit
		if (p) {
			const lake = Math.hypot(p.x - LAKE.x, p.z - LAKE.z);
			setLoopVolume("lakeBed", LAKE_LEVEL * (1 - smooth(LAKE.waterR, LAKE.waterR + 34, lake)) * duck.current);
			const core = Math.hypot(p.x - CLEARINGS.core.x, p.z - CLEARINGS.core.z);
			setLoopVolume("coreBed", CORE_LEVEL * (1 - smooth(8, 46, core)) * duck.current);
			const hill = Math.hypot(p.x - LOOKOUT.x, p.z - LOOKOUT.z);
			setLoopVolume("windBed", WIND_LEVEL * smooth(LOOKOUT.h * 0.35, LOOKOUT.h, p.y) * (1 - smooth(30, 60, hill)) * duck.current);
		}

		const k = Math.min(1, speed.current / 12);
		setLoopVolume("engine", driving ? (0.07 + k * 0.28) * duck.current : 0);
		if (driving) setLoopRate("engine", 0.7 + k * 0.9);
		// Rotors: always spinning, pitched up when cruising or climbing
		const lift = Math.max(0, Math.min(1, climb.current / 8));
		setLoopVolume("rotor", flying ? (0.12 + k * 0.12 + lift * 0.08) * duck.current : 0);
		if (flying) setLoopRate("rotor", 0.92 + Math.min(1, speed.current / 17) * 0.3 + lift * 0.15);
	});

	return null;
};

export default SoundDirector;
