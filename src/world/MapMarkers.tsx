import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { FaCheck, FaLock, FaFutbol } from "react-icons/fa";
import { useLang } from "../i18n/LanguageContext";
import type { Station } from "./layout";
import type { Followable } from "./CameraRig";
import { heightAt, zonePeaks } from "./lib/terrain";
import { CLEARINGS, TRAILS, type ClearingId } from "./lib/trails";

/** Destinations already standing (the rest say "coming soon" on the map) */
const BUILT: ClearingId[] = ["lake", "core", "track", "lookout", "garden"];
import { useWorld } from "./state";
import { zoneSummary } from "./zoneInfo";
import { SparkIcon } from "./icons";

/*
 * Map view labels: one over every zone's peak (locked, open or visited) and
 * a "you" marker on the explorer. Shown only while the map is open.
 */

type Status = "locked" | "open" | "visited";

const MapMarkers: React.FC<{ stations: Station[]; follow: React.RefObject<Followable | null> }> = ({ stations, follow }) => {
	const { lang, ui } = useLang();
	const overview = useWorld((s) => s.overview);
	const unlocked = useWorld((s) => s.unlocked);
	const visited = useWorld((s) => s.visited);
	const explored = useWorld((s) => s.explored);
	const you = useRef<THREE.Group>(null);

	useFrame(() => {
		const p = follow.current?.currPos;
		if (p && you.current) you.current.position.set(p.x, p.y + 2.5, p.z);
	});

	if (!overview) return null;

	// A zone is locked while any barrier before it (further down the valley) stands
	const gates = stations.filter((s) => s.barrier);
	const status = (st: Station): Status => {
		if (visited[st.zoneId]) return "visited";
		const blocked = gates.some((g) => g.barrier!.z >= st.terminal.z - 0.01 && !unlocked[g.zoneId]);
		return blocked ? "locked" : "open";
	};

	return (
		<>
			{stations.map((st) => {
				const peak = zonePeaks.find((p) => p.id === st.zoneId)!;
				const s = status(st);
				const title = zoneSummary(st.zoneId, lang, ui)?.title ?? st.zoneId;
				return (
					<Html
						key={st.zoneId}
						position={[peak.x, heightAt(peak.x, peak.z) + 6, peak.z]}
						zIndexRange={[1, 0]}
						style={{ pointerEvents: "none" }}>
						<div className={`map-label map-label--${s}`}>
							<span className="map-label-icon" aria-hidden>
								{s === "locked" ? <FaLock /> : s === "visited" ? <FaCheck /> : <SparkIcon />}
							</span>
							<span className="map-label-text">{title}</span>
							<span className="sr-only">
								{" "}
								· {s === "locked" ? ui.world.map.locked : s === "visited" ? ui.world.map.visited : ui.world.map.open_}
							</span>
						</div>
					</Html>
				);
			})}
			{/* Trails: their name (and destination, still being built) and whether they've been walked */}
			{TRAILS.filter((t) => !t.ring).map((trail) => {
				const done = trail.id in explored;
				// Trails into a clearing are labelled over it; the loop at its middle
				const ends = trail.id === trail.to;
				const c = CLEARINGS[trail.to];
				const mid = trail.points[Math.floor(trail.points.length * 0.55)];
				const [x, z] = ends ? [c.x, c.z] : [mid.x, mid.z];
				return (
					<Html key={trail.id} position={[x, heightAt(x, z) + 4, z]} zIndexRange={[1, 0]} style={{ pointerEvents: "none" }}>
						<div className={`map-label map-label--trail${done ? " map-label--explored" : ""}`}>
							<span className="map-label-icon" aria-hidden>
								{done ? <FaCheck /> : "⋯"}
							</span>
							<span className="map-label-text">
								{ui.world.trails[trail.id]}
								{ends && !BUILT.includes(trail.to) && <span className="map-label-note"> · {ui.world.trails.soon}</span>}
							</span>
							<span className="sr-only"> · {done ? ui.world.map.explored : ui.world.map.toExplore}</span>
						</div>
					</Html>
				);
			})}
			{/* Places off the trails' ends */}
			<Html position={[CLEARINGS.pitch.x, heightAt(CLEARINGS.pitch.x, CLEARINGS.pitch.z) + 4, CLEARINGS.pitch.z]} zIndexRange={[1, 0]} style={{ pointerEvents: "none" }}>
				<div className="map-label map-label--trail map-label--explored">
					<span className="map-label-icon" aria-hidden>
						<FaFutbol />
					</span>
					<span className="map-label-text">{ui.world.trails.pitch}</span>
				</div>
			</Html>
			<group ref={you}>
				<Html zIndexRange={[2, 1]} style={{ pointerEvents: "none" }}>
					<div className="map-you">
						<span className="map-you-dot" aria-hidden />
						{ui.world.map.you}
					</div>
				</Html>
			</group>
		</>
	);
};

export default MapMarkers;
