import React, { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Followable } from "../CameraRig";
import type { Station } from "../layout";
import { STATION_ZONES } from "../layout";
import { CLEARINGS } from "../lib/trails";
import { PLAZA_R } from "../AiCore";
import { useWorld } from "../state";
import { resetVoice, say } from "./voice";

/*
 * Decides when the robot guide speaks: on entering, near the first closed
 * barrier, at the first unlock, the first project terminal, half and all of
 * the constellations, on reaching Orion, the lake and the AI core, and once
 * if the explorer stands still for a while.
 */

const BARRIER_NOTICE = 24;
const ORION_NOTICE = 20;
const LAKE_NOTICE = CLEARINGS.lake.r + 4;
const CORE_NOTICE = PLAZA_R + 8;
const PITCH_NOTICE = CLEARINGS.pitch.r;
const TRACK_NOTICE = CLEARINGS.track.r + 2;
const LOOKOUT_NOTICE = CLEARINGS.lookout.r + 3;
const GARDEN_NOTICE = CLEARINGS.garden.r;
const IDLE_SECONDS = 30;

interface Props {
	follow: React.RefObject<Followable | null>;
	stations: Station[];
}

const VoiceDirector: React.FC<Props> = ({ follow, stations }) => {
	const still = useRef({ pos: new THREE.Vector3(), t: 0, has: false });
	const frame = useRef(0);

	// Events from the world state
	useEffect(() => {
		const total = STATION_ZONES.length;
		const count = (v: Record<string, true>) => STATION_ZONES.filter((id) => v[id]).length;
		if (useWorld.getState().entered) say("welcome", 1500);
		const unsub = useWorld.subscribe((s, prev) => {
			if (s.entered && !prev.entered) say("welcome", 1500);
			// After the unlock sound
			if (Object.keys(s.unlocked).length > Object.keys(prev.unlocked).length) say("unlocked", 900);
			if (s.openTerminal && !prev.openTerminal && stations.find((st) => st.zoneId === s.openTerminal)?.kind === "project") say("terminal", 700);
			const n = count(s.visited);
			const was = count(prev.visited);
			// After the constellation chime
			if (n >= Math.ceil(total / 2) && was < Math.ceil(total / 2)) say("half", 2200);
			if (n === total && was < total) say("complete", 2200);
		});
		return () => {
			unsub();
			resetVoice();
		};
	}, [stations]);

	// Places: checked a few times a second
	useFrame((_, delta) => {
		const world = useWorld.getState();
		const p = follow.current?.currPos;
		if (!world.entered || !p) return;

		// Idle: the explorer hasn't moved, and isn't reading or looking at the map
		const st = still.current;
		if (!st.has || st.pos.distanceToSquared(p) > 0.25 || world.openTerminal || world.overview) {
			st.pos.copy(p);
			st.has = true;
			st.t = 0;
		} else if ((st.t += delta) > IDLE_SECONDS) say("idle");

		if (++frame.current % 10) return;
		const near = (x: number, z: number, r: number) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r;
		for (const s of stations) {
			const b = s.barrier;
			if (b && !world.unlocked[s.zoneId] && near(b.x, b.z, BARRIER_NOTICE)) say("barrier");
			if (s.zoneId === "orion" && near(s.terminal.x, s.terminal.z, ORION_NOTICE)) say("orion");
		}
		if (near(CLEARINGS.lake.x, CLEARINGS.lake.z, LAKE_NOTICE)) say("lake");
		if (near(CLEARINGS.core.x, CLEARINGS.core.z, CORE_NOTICE)) say("core");
		if (near(CLEARINGS.pitch.x, CLEARINGS.pitch.z, PITCH_NOTICE)) say("pitch");
		if (near(CLEARINGS.track.x, CLEARINGS.track.z, TRACK_NOTICE)) say("track");
		if (near(CLEARINGS.lookout.x, CLEARINGS.lookout.z, LOOKOUT_NOTICE)) say("lookout");
		if (near(CLEARINGS.garden.x, CLEARINGS.garden.z, GARDEN_NOTICE)) say("garden");
	});

	return null;
};

export default VoiceDirector;
