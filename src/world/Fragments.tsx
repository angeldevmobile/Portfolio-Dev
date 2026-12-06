import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { Followable } from "./CameraRig";
import type { Fragment } from "./layout";
import { PALETTE } from "./palette";
import { FRAGMENT_COUNT, useWorld } from "./state";
import { playSound } from "./audio/sound";
import { say } from "./audio/voice";

/*
 * Data fragments: ten floating crystals hidden off the path. Walk into one to
 * pick it up; all ten turn the explorer robot gold.
 */

const PICK_RADIUS = 1.5;
const PICK_HEIGHT = 2.4;
const BURST = 0.7;

const coreMat = new THREE.MeshBasicMaterial({ color: "#a5f3fc", toneMapped: false });
const shellMat = new THREE.MeshBasicMaterial({
	color: PALETTE.accent,
	transparent: true,
	opacity: 0.35,
	blending: THREE.AdditiveBlending,
	depthWrite: false,
	toneMapped: false,
});
const moteMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });

/** Soft round glow, drawn once */
const glowTexture = (() => {
	let tex: THREE.CanvasTexture | null = null;
	return () => {
		if (tex) return tex;
		const c = document.createElement("canvas");
		c.width = c.height = 64;
		const ctx = c.getContext("2d")!;
		const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
		g.addColorStop(0, "rgba(103, 232, 249, 0.9)");
		g.addColorStop(0.35, "rgba(34, 211, 238, 0.35)");
		g.addColorStop(1, "rgba(34, 211, 238, 0)");
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, 64, 64);
		tex = new THREE.CanvasTexture(c);
		return tex;
	};
})();

const Crystal: React.FC<{ fragment: Fragment; follow: React.RefObject<Followable | null>; index: number }> = ({ fragment, follow, index }) => {
	const group = useRef<THREE.Group>(null);
	const spin = useRef<THREE.Group>(null);
	const motes = useRef<THREE.Group>(null);
	const ring = useRef<THREE.Mesh>(null);
	const ringMat = useMemo(
		() => new THREE.MeshBasicMaterial({ color: PALETTE.accent, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
		[],
	);
	const glowMat = useMemo(
		() => new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
		[],
	);
	// Picked up in an earlier render (e.g. after switching explorer): stay gone
	const burst = useRef(useWorld.getState().fragments[fragment.id] ? BURST : -1);

	useFrame(({ clock }, delta) => {
		const g = group.current;
		if (!g) return;
		const t = clock.elapsedTime + index * 1.3;

		if (burst.current >= 0) {
			// Picked up: swell, rise and fade, with a ring spreading out
			burst.current += delta;
			const k = Math.min(1, burst.current / BURST);
			g.visible = k < 1;
			if (spin.current) {
				spin.current.scale.setScalar(1 + k * 0.8);
				spin.current.position.y = k * 0.8;
			}
			glowMat.opacity = 1 - k;
			if (ring.current) ring.current.scale.setScalar(0.4 + k * 3);
			ringMat.opacity = 0.8 * (1 - k);
			return;
		}

		if (spin.current) {
			spin.current.rotation.y = t * 1.1;
			spin.current.position.y = Math.sin(t * 1.6) * 0.15;
		}
		if (motes.current) motes.current.rotation.y = -t * 0.8;
		glowMat.opacity = 0.75 + Math.sin(t * 3) * 0.2;

		const p = follow.current?.currPos;
		if (!p) return;
		const dx = p.x - fragment.x;
		const dz = p.z - fragment.z;
		if (dx * dx + dz * dz < PICK_RADIUS * PICK_RADIUS && Math.abs(p.y - fragment.y) < PICK_HEIGHT) {
			burst.current = 0;
			useWorld.getState().collect(fragment.id);
		}
	});

	return (
		<group ref={group} position={[fragment.x, fragment.y, fragment.z]}>
			<group ref={spin}>
				<mesh material={coreMat} scale={[1, 1.7, 1]}>
					<octahedronGeometry args={[0.2, 0]} />
				</mesh>
				<mesh material={shellMat} scale={[1, 1.7, 1]}>
					<octahedronGeometry args={[0.32, 0]} />
				</mesh>
				<sprite material={glowMat} scale={[1.8, 1.8, 1]} />
			</group>
			<group ref={motes}>
				{[0, 1, 2].map((i) => (
					<mesh key={i} material={moteMat} position={[Math.cos((i / 3) * Math.PI * 2) * 0.6, (i - 1) * 0.25, Math.sin((i / 3) * Math.PI * 2) * 0.6]}>
						<boxGeometry args={[0.05, 0.05, 0.05]} />
					</mesh>
				))}
			</group>
			<mesh ref={ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]}>
				<ringGeometry args={[0.45, 0.55, 32]} />
			</mesh>
		</group>
	);
};

const Fragments: React.FC<{ fragments: Fragment[]; follow: React.RefObject<Followable | null> }> = ({ fragments, follow }) => {
	// Sound and the guide's voice for pickups
	useEffect(
		() =>
			useWorld.subscribe((s, prev) => {
				const n = Object.keys(s.fragments).length;
				if (n === Object.keys(prev.fragments).length) return;
				playSound("pickup");
				if (n === 1) say("fragment", 700);
				if (n === FRAGMENT_COUNT) {
					window.setTimeout(() => playSound("fanfare"), 600);
					say("allFragments", 2600);
				}
			}),
		[],
	);

	return (
		<>
			{fragments.map((f, i) => (
				<Crystal key={f.id} fragment={f} follow={follow} index={i} />
			))}
		</>
	);
};

export default Fragments;
