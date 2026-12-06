import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useLang } from "../i18n/LanguageContext";
import type { Station } from "./layout";
import { useWorld } from "./state";
import { PALETTE } from "./palette";
import { zoneSummary } from "./zoneInfo";
import { FONT, MONO, useCanvasTexture, useHoloMaterial } from "./props/holo";

const bodyMat = new THREE.MeshStandardMaterial({ color: "#2a3552", flatShading: true, roughness: 0.55, metalness: 0.35 });
const darkMat = new THREE.MeshStandardMaterial({ color: "#121827", flatShading: true, roughness: 0.6, metalness: 0.4 });

/** Cut a line with an ellipsis so it fits `max` pixels in the current font */
const clip = (ctx: CanvasRenderingContext2D, text: string, max: number) => {
	if (ctx.measureText(text).width <= max) return text;
	let t = text;
	while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
	return `${t.trimEnd()}…`;
};

/** Holographic console beside the path; the panel itself opens in the DOM (HoloTerminal) */
const Terminal: React.FC<{ station: Station }> = ({ station }) => {
	const { lang, ui } = useLang();
	const near = useWorld((s) => s.nearTerminal === station.zoneId);
	const info = zoneSummary(station.zoneId, lang, ui);
	const holo = useRef<THREE.Group>(null);
	const ring = useRef<THREE.MeshBasicMaterial>(null);
	const icon = useRef<THREE.Mesh>(null);

	const texture = useCanvasTexture(
		1024,
		512,
		(ctx) => {
			ctx.clearRect(0, 0, 1024, 512);
			ctx.fillStyle = "rgba(8, 40, 56, 0.4)";
			ctx.fillRect(12, 12, 1000, 488);
			ctx.strokeStyle = PALETTE.accent;
			ctx.lineWidth = 5;
			ctx.strokeRect(14, 14, 996, 484);
			ctx.fillStyle = "#a5f3fc";
			ctx.font = `600 34px ${MONO}`;
			ctx.fillText(`> zone://${station.zoneId}`, 50, 80);
			if (info) {
				// Long titles shrink to fit the panel instead of running off it
				ctx.fillStyle = "#e6fbff";
				ctx.font = `800 110px ${FONT}`;
				const tw = ctx.measureText(info.title).width;
				if (tw > 924) ctx.font = `800 ${Math.floor((110 * 924) / tw)}px ${FONT}`;
				ctx.fillText(info.title, 50, 220);
				ctx.fillStyle = PALETTE.accent;
				ctx.font = `600 40px ${FONT}`;
				ctx.fillText(clip(ctx, info.subtitle, 924), 50, 290);
				ctx.fillStyle = "#cbd5e1";
				ctx.font = `400 36px ${FONT}`;
				ctx.fillText(clip(ctx, info.tagline, 924), 50, 360);
			}
			ctx.fillStyle = "#e6fbff";
			ctx.font = `700 36px ${MONO}`;
			ctx.fillText("[ E ]", 50, 450);
		},
		[lang, ui, station.zoneId],
	);
	const material = useHoloMaterial(texture);

	useFrame(({ clock }) => {
		const t = clock.elapsedTime;
		if (holo.current) holo.current.position.y = 2.55 + Math.sin(t * 1.3) * 0.06;
		if (icon.current) icon.current.rotation.y = t * 1.2;
		if (ring.current) ring.current.opacity = near ? 0.75 + Math.sin(t * 6) * 0.2 : 0.25 + Math.sin(t * 2) * 0.08;
	});

	const { terminal } = station;
	return (
		<RigidBody type="fixed" colliders={false} position={[terminal.x, terminal.y, terminal.z]} rotation={[0, terminal.rotY, 0]}>
			<CuboidCollider args={[0.55, 0.6, 0.45]} position={[0, 0.6, 0]} />
			{/* Pedestal and slanted console */}
			<mesh position={[0, 0.5, 0]} material={darkMat}>
				<cylinderGeometry args={[0.38, 0.55, 1, 8]} />
			</mesh>
			<mesh position={[0, 1.1, 0.05]} rotation={[-0.6, 0, 0]} material={bodyMat}>
				<boxGeometry args={[1.1, 0.12, 0.7]} />
			</mesh>
			<mesh position={[0, 1.17, 0.09]} rotation={[-0.6 - Math.PI / 2, 0, 0]}>
				<planeGeometry args={[0.9, 0.5]} />
				<meshBasicMaterial color={PALETTE.accent} transparent opacity={0.55} toneMapped={false} />
			</mesh>
			{/* Ground ring: brighter when you're close enough to open it */}
			<mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<ringGeometry args={[1.3, 1.45, 40]} />
				<meshBasicMaterial ref={ring} color={PALETTE.accent} transparent toneMapped={false} depthWrite={false} />
			</mesh>
			{/* Floating hologram */}
			<group ref={holo} position={[0, 2.55, 0]}>
				<mesh material={material}>
					<planeGeometry args={[2.4, 1.2]} />
				</mesh>
				<mesh ref={icon} position={[0, 0.95, 0]}>
					<octahedronGeometry args={[0.16, 0]} />
					<meshBasicMaterial color={PALETTE.accent} toneMapped={false} wireframe />
				</mesh>
			</group>
		</RigidBody>
	);
};

export default Terminal;
