import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { DECK, LOOKOUT, onHill } from "./lib/lookout";
import { CLEARINGS } from "./lib/trails";
import { TRACK } from "./lib/track";
import { heightAt, pathX } from "./lib/terrain";
import { PALETTE } from "./palette";
import { useLang } from "../i18n/LanguageContext";

/*
 * The lookout on the hill at the head of the valley: a deck jutting out over
 * the north face with a railing, coin-operated binoculars aimed at Orion, a
 * panorama board that points out what can be seen from up here, and a bench.
 * Lives inside <Physics>.
 */

const { x: DX, z: DZ, y: DY, dirX, dirZ, length: DL, width: DW } = DECK;
/** Rotation about y that turns local +z to face out over the valley */
const FACING = Math.atan2(dirX, dirZ);
const THICK = 0.3;

const deckMat = new THREE.MeshStandardMaterial({ color: "#3a4566", flatShading: true, roughness: 0.75 });
const darkMat = new THREE.MeshStandardMaterial({ color: "#1f2740", flatShading: true, roughness: 0.7 });
const metalMat = new THREE.MeshStandardMaterial({ color: "#8a97b8", roughness: 0.35, metalness: 0.55 });
const glowMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });
const lensMat = new THREE.MeshBasicMaterial({ color: "#a5f3fc", toneMapped: false });

/** Deck-local (x across, as the FACING rotation turns it; z outwards) → world */
const toWorld = (x: number, z: number) => ({ x: DX + x * dirZ + z * dirX, z: DZ - x * dirX + z * dirZ });

/* ---------- Deck, railing, posts ---------- */

const POSTS: [number, number][] = [
	[-DW / 2 + 0.2, DL / 2 - 0.2],
	[DW / 2 - 0.2, DL / 2 - 0.2],
	[-DW / 2 + 0.2, 0.3],
	[DW / 2 - 0.2, 0.3],
];

const Deck: React.FC = () => {
	// Legs down to the slope under the outer half of the deck
	const legs = useMemo(
		() =>
			POSTS.map(([x, z]) => {
				const w = toWorld(x, z);
				const ground = heightAt(w.x, w.z) - 0.4;
				return { x, z, len: Math.max(0.2, DY - THICK - ground), mid: (DY - THICK + ground) / 2 };
			}),
		[],
	);
	const rail = 1.05;
	return (
		<group position={[DX, 0, DZ]} rotation={[0, FACING, 0]}>
			<RigidBody type="fixed" colliders={false}>
				<mesh position={[0, DY - THICK / 2, 0]} material={deckMat}>
					<boxGeometry args={[DW, THICK, DL]} />
				</mesh>
				<CuboidCollider args={[DW / 2, THICK / 2, DL / 2]} position={[0, DY - THICK / 2, 0]} />
				{/* Railing: front and both sides, open at the back towards the summit */}
				{(
					[
						[0, DL / 2 - 0.05, DW, true],
						[-DW / 2 + 0.05, 0.6, DL - 1.2, false],
						[DW / 2 - 0.05, 0.6, DL - 1.2, false],
					] as const
				).map(([x, z, len, across], i) => (
					<group key={i} position={[x, DY, z]}>
						<mesh position={[0, rail, 0]} material={glowMat}>
							<boxGeometry args={across ? [len, 0.06, 0.06] : [0.06, 0.06, len]} />
						</mesh>
						<mesh position={[0, rail * 0.5, 0]} material={metalMat}>
							<boxGeometry args={across ? [len, 0.04, 0.04] : [0.04, 0.04, len]} />
						</mesh>
						{Array.from({ length: Math.round(len / 1.2) + 1 }, (_, k) => {
							const t = -len / 2 + (k * len) / Math.round(len / 1.2);
							return (
								<mesh key={k} position={across ? [t, rail / 2, 0] : [0, rail / 2, t]} material={metalMat}>
									<boxGeometry args={[0.07, rail, 0.07]} />
								</mesh>
							);
						})}
						<CuboidCollider args={across ? [len / 2, 0.6, 0.06] : [0.06, 0.6, len / 2]} position={[0, 0.6, 0]} />
					</group>
				))}
			</RigidBody>
			{legs.map((l, i) => (
				<mesh key={i} position={[l.x, l.mid, l.z]} material={darkMat}>
					<boxGeometry args={[0.22, l.len, 0.22]} />
				</mesh>
			))}
			{/* Glowing strip along the deck's front edge */}
			<mesh position={[0, DY - THICK / 2, DL / 2 + 0.01]} material={glowMat}>
				<boxGeometry args={[DW, 0.05, 0.02]} />
			</mesh>
		</group>
	);
};

/* ---------- Binoculars ---------- */

/** Aimed at Orion's summit */
const ORION = { x: pathX(-222), z: -222 };

const Binoculars: React.FC = () => {
	const w = toWorld(1.2, DL / 2 - 0.8);
	const yaw = Math.atan2(ORION.x - w.x, ORION.z - w.z);
	return (
		<group position={[w.x, DY, w.z]}>
			<mesh position={[0, 0.55, 0]} material={darkMat}>
				<cylinderGeometry args={[0.07, 0.12, 1.1, 8]} />
			</mesh>
			<group position={[0, 1.18, 0]} rotation={[0, yaw, 0]}>
				<group rotation={[-0.08, 0, 0]}>
					<mesh material={metalMat}>
						<boxGeometry args={[0.46, 0.24, 0.3]} />
					</mesh>
					{[-0.11, 0.11].map((x) => (
						<React.Fragment key={x}>
							<mesh position={[x, 0.02, 0.24]} rotation={[Math.PI / 2, 0, 0]} material={metalMat}>
								<cylinderGeometry args={[0.075, 0.085, 0.24, 10]} />
							</mesh>
							<mesh position={[x, 0.02, 0.365]} material={lensMat}>
								<circleGeometry args={[0.065, 12]} />
							</mesh>
						</React.Fragment>
					))}
				</group>
			</group>
		</group>
	);
};

/* ---------- Panorama board ---------- */

const PanoramaBoard: React.FC = () => {
	const { ui } = useLang();
	const w = toWorld(-1.4, DL / 2 - 0.75);
	const tex = useMemo(() => {
		const c = document.createElement("canvas");
		c.width = 1024;
		c.height = 320;
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = 4;
		return t;
	}, []);

	useEffect(() => {
		const ctx = (tex.image as HTMLCanvasElement).getContext("2d")!;
		const W = 1024;
		const H = 320;
		ctx.fillStyle = "#06101e";
		ctx.fillRect(0, 0, W, H);
		ctx.strokeStyle = PALETTE.accent;
		ctx.lineWidth = 6;
		ctx.strokeRect(6, 6, W - 12, H - 12);

		// What is where, as seen from the deck: left/right of straight ahead, within ±75°
		const FIELD = (75 * Math.PI) / 180;
		const bearing = (x: number, z: number) => {
			const vx = x - w.x;
			const vz = z - w.z;
			return Math.atan2(vx * -dirZ + vz * dirX, vx * dirX + vz * dirZ);
		};
		const toX = (b: number) => W / 2 + (b / FIELD) * (W / 2 - 70);

		// A ridge line along the bottom: the range as a silhouette, Orion the tallest
		const ob = toX(bearing(ORION.x, ORION.z));
		ctx.beginPath();
		ctx.moveTo(20, 270);
		for (let x = 20; x <= W - 20; x += 8) {
			const peak = Math.max(0, 1 - Math.abs(x - ob) / 70) * 95;
			const ridge = 26 + Math.sin(x * 0.031) * 14 + Math.sin(x * 0.083 + 1) * 8;
			ctx.lineTo(x, 270 - Math.max(ridge, peak));
		}
		ctx.lineTo(W - 20, 270);
		ctx.closePath();
		ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
		ctx.fill();
		ctx.strokeStyle = "rgba(103, 232, 249, 0.8)";
		ctx.lineWidth = 3;
		ctx.stroke();

		const marks = [
			{ label: ui.world.trails.orion, x: ORION.x, z: ORION.z, top: true },
			{ label: ui.world.trails.town, x: pathX(165), z: 165 },
			{ label: ui.world.trails.track, x: TRACK.x, z: TRACK.z },
			{ label: ui.world.trails.lake, x: CLEARINGS.lake.x, z: CLEARINGS.lake.z },
			{ label: ui.world.trails.pitch, x: CLEARINGS.pitch.x, z: CLEARINGS.pitch.z },
			{ label: ui.world.trails.core, x: CLEARINGS.core.x, z: CLEARINGS.core.z },
		];
		ctx.textAlign = "center";
		// Stagger the labels in two rows so neighbours don't overlap
		const placed = marks
			.map((m) => ({ ...m, b: bearing(m.x, m.z) }))
			.filter((m) => Math.abs(m.b) < FIELD)
			.sort((a, b) => a.b - b.b);
		placed.forEach((m, i) => {
			const x = toX(m.b);
			const y = m.top ? 70 : i % 2 ? 112 : 150;
			ctx.strokeStyle = "rgba(240, 253, 255, 0.55)";
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(x, y + 12);
			ctx.lineTo(x, m.top ? 270 - 95 : 236);
			ctx.stroke();
			ctx.fillStyle = m.top ? "#f0fdff" : "#c7f9ff";
			ctx.font = m.top ? "700 38px system-ui, sans-serif" : "600 28px system-ui, sans-serif";
			ctx.fillText(m.label, Math.min(W - 90, Math.max(90, x)), y);
		});
		tex.needsUpdate = true;
	}, [ui, tex, w.x, w.z]);

	return (
		<group position={[w.x, DY, w.z]} rotation={[0, FACING + Math.PI, 0]}>
			<mesh position={[0, 0.45, 0]} material={darkMat}>
				<boxGeometry args={[0.12, 0.9, 0.12]} />
			</mesh>
			{/* Tilted towards whoever stands behind it looking out */}
			<group position={[0, 0.98, 0]} rotation={[-0.9, 0, 0]}>
				<mesh material={darkMat} position={[0, 0, -0.03]}>
					<boxGeometry args={[1.66, 0.56, 0.05]} />
				</mesh>
				<mesh>
					<planeGeometry args={[1.6, 0.5]} />
					<meshBasicMaterial map={tex} toneMapped={false} />
				</mesh>
			</group>
		</group>
	);
};

/* ---------- Bench on the summit ---------- */

const Bench: React.FC = () => {
	const [x, z] = onHill(3.2, -12);
	return (
		<group position={[x, LOOKOUT.h, z]} rotation={[0, FACING, 0]}>
			<mesh position={[0, 0.45, 0]} material={deckMat}>
				<boxGeometry args={[2.2, 0.08, 0.5]} />
			</mesh>
			<mesh position={[0, 0.78, -0.24]} rotation={[-0.15, 0, 0]} material={deckMat}>
				<boxGeometry args={[2.2, 0.36, 0.06]} />
			</mesh>
			{[-0.95, 0.95].map((bx) => (
				<mesh key={bx} position={[bx, 0.22, 0]} material={darkMat}>
					<boxGeometry args={[0.08, 0.45, 0.45]} />
				</mesh>
			))}
		</group>
	);
};

const Lookout: React.FC = () => (
	<>
		<Deck />
		<Binoculars />
		<PanoramaBoard />
		<Bench />
	</>
);

export default Lookout;
