import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { FaCheck, FaLock } from "react-icons/fa";
import { useLang } from "../i18n/LanguageContext";
import type { Station } from "./layout";
import type { Followable } from "./CameraRig";
import { heightAt, zonePeaks } from "./lib/terrain";
import { useWorld } from "./state";
import { zoneSummary } from "./zoneInfo";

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
								{s === "locked" ? <FaLock /> : s === "visited" ? <FaCheck /> : "✦"}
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
