import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { Npc } from "../layout";
import { PALETTE } from "../palette";

/*
 * Townsfolk: little service bots (smaller than the explorer) and drones.
 * Purely visual, no physics, so they never shove the player around.
 */
const darkMat = new THREE.MeshStandardMaterial({ color: "#1f2740", flatShading: true, roughness: 0.7 });
const screenMat = new THREE.MeshStandardMaterial({ color: "#05070f", roughness: 0.2, metalness: 0.6 });
const eyeMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });

const useShell = (tint: string) =>
	useMemo(() => new THREE.MeshStandardMaterial({ color: tint, flatShading: true, roughness: 0.5, metalness: 0.2 }), [tint]);

export interface BotRefs {
	root: React.RefObject<THREE.Group | null>;
	armL: React.RefObject<THREE.Group | null>;
	armR: React.RefObject<THREE.Group | null>;
	eyes: React.RefObject<THREE.Group | null>;
}

/** Compact bot body; animation is driven by the parent through refs */
export const BotBody: React.FC<{ tint: string; refs: BotRefs }> = ({ tint, refs }) => {
	const shell = useShell(tint);
	return (
		<group ref={refs.root}>
			<mesh position={[0, 0.16, 0]} material={darkMat}>
				<cylinderGeometry args={[0.2, 0.26, 0.2, 8]} />
			</mesh>
			<mesh position={[0, 0.55, 0]} material={shell}>
				<capsuleGeometry args={[0.24, 0.3, 4, 8]} />
			</mesh>
			{[
				{ side: -1, ref: refs.armL },
				{ side: 1, ref: refs.armR },
			].map(({ side, ref }) => (
				<group key={side} ref={ref} position={[side * 0.3, 0.7, 0]}>
					<mesh position={[0, -0.16, 0]} material={darkMat}>
						<capsuleGeometry args={[0.055, 0.22, 4, 6]} />
					</mesh>
				</group>
			))}
			<group position={[0, 1.02, 0]}>
				<mesh material={shell}>
					<boxGeometry args={[0.46, 0.34, 0.38]} />
				</mesh>
				<mesh position={[0, 0, 0.191]} material={screenMat}>
					<planeGeometry args={[0.36, 0.22]} />
				</mesh>
				<group ref={refs.eyes} position={[0, 0.005, 0.196]}>
					{[-1, 1].map((s) => (
						<mesh key={s} position={[s * 0.08, 0, 0]} material={eyeMat}>
							<circleGeometry args={[0.035, 10]} />
						</mesh>
					))}
				</group>
				<mesh position={[0, 0.27, 0]} material={darkMat}>
					<cylinderGeometry args={[0.012, 0.012, 0.2, 5]} />
				</mesh>
				<mesh position={[0, 0.38, 0]} material={eyeMat}>
					<sphereGeometry args={[0.035, 8, 6]} />
				</mesh>
			</group>
		</group>
	);
};

export const useBotRefs = (): BotRefs => ({
	root: useRef<THREE.Group>(null),
	armL: useRef<THREE.Group>(null),
	armR: useRef<THREE.Group>(null),
	eyes: useRef<THREE.Group>(null),
});

export const blink = (eyes: THREE.Group | null, t: number, seed: number) => {
	if (!eyes) return;
	const phase = (t + seed * 1.7) % 4;
	eyes.scale.y = phase < 0.12 ? 0.1 : 1;
};

type Surface = (x: number, z: number) => number;

/** Stands by the path and waves at whoever arrives */
const Waver: React.FC<{ npc: Npc; surface: Surface }> = ({ npc, surface }) => {
	const refs = useBotRefs();
	const group = useRef<THREE.Group>(null);
	const y = surface(npc.a.x, npc.a.z);
	useFrame(({ clock }) => {
		const t = clock.elapsedTime;
		// Waves in bursts
		const waving = Math.sin(t * 0.8 + npc.seed) > -0.2;
		if (refs.armR.current) refs.armR.current.rotation.z = waving ? 2.4 + Math.sin(t * 9) * 0.45 : 0.15;
		if (refs.root.current) refs.root.current.position.y = Math.sin(t * 2) * 0.02;
		blink(refs.eyes.current, t, npc.seed);
	});
	return (
		<group ref={group} position={[npc.a.x, y, npc.a.z]} rotation={[0, Math.PI * 0.85, 0]}>
			<BotBody tint={npc.tint} refs={refs} />
		</group>
	);
};

/** Walks back and forth between a and b, pausing at each end */
const Walker: React.FC<{ npc: Npc; surface: Surface }> = ({ npc, surface }) => {
	const refs = useBotRefs();
	const group = useRef<THREE.Group>(null);
	const b = npc.b ?? npc.a;
	const length = Math.hypot(b.x - npc.a.x, b.z - npc.a.z);
	const SPEED = 1.3;
	const PAUSE = 2.5;

	useFrame(({ clock }) => {
		const g = group.current;
		if (!g) return;
		const walk = length / SPEED;
		const cycle = (walk + PAUSE) * 2;
		const t = (clock.elapsedTime + npc.seed * 5) % cycle;

		let k: number;
		let forward: boolean;
		let moving = true;
		if (t < walk) [k, forward] = [t / walk, true];
		else if (t < walk + PAUSE) [k, forward, moving] = [1, true, false];
		else if (t < walk * 2 + PAUSE) [k, forward] = [1 - (t - walk - PAUSE) / walk, false];
		else [k, forward, moving] = [0, false, false];

		const x = npc.a.x + (b.x - npc.a.x) * k;
		const z = npc.a.z + (b.z - npc.a.z) * k;
		g.position.set(x, surface(x, z), z);
		const dir = forward ? 1 : -1;
		const targetRot = Math.atan2((b.x - npc.a.x) * dir, (b.z - npc.a.z) * dir);
		// Turn smoothly at the ends
		const diff = Math.atan2(Math.sin(targetRot - g.rotation.y), Math.cos(targetRot - g.rotation.y));
		g.rotation.y += diff * 0.08;

		const swing = moving ? Math.sin(clock.elapsedTime * 8) : 0;
		if (refs.armL.current) refs.armL.current.rotation.x = swing * 0.6;
		if (refs.armR.current) refs.armR.current.rotation.x = -swing * 0.6;
		if (refs.root.current) refs.root.current.position.y = moving ? Math.abs(swing) * 0.05 : 0;
		blink(refs.eyes.current, clock.elapsedTime, npc.seed);
	});

	return (
		<group ref={group}>
			<BotBody tint={npc.tint} refs={refs} />
		</group>
	);
};

/** Quad drone circling around a point, with spinning rotors and a blinking light */
const Drone: React.FC<{ npc: Npc; surface: Surface }> = ({ npc, surface }) => {
	const group = useRef<THREE.Group>(null);
	const rotors = useRef<(THREE.Mesh | null)[]>([]);
	const light = useRef<THREE.MeshBasicMaterial>(null);
	const shell = useShell(npc.tint);
	const base = surface(npc.a.x, npc.a.z);
	const RADIUS = 6;

	useFrame(({ clock }) => {
		const t = clock.elapsedTime * 0.35 + npc.seed;
		const g = group.current;
		if (!g) return;
		g.position.set(npc.a.x + Math.cos(t) * RADIUS, base + 14 + Math.sin(t * 3) * 0.6, npc.a.z + Math.sin(t) * RADIUS);
		// Faces along the circle and banks into the turn
		g.rotation.set(0, -t, 0.18);
		rotors.current.forEach((r) => r && (r.rotation.y += 0.9));
		light.current?.color.set(Math.sin(clock.elapsedTime * 5 + npc.seed) > 0.4 ? PALETTE.accent : "#0b3a44");
	});

	return (
		<group ref={group}>
			<mesh material={shell}>
				<boxGeometry args={[0.5, 0.16, 0.5]} />
			</mesh>
			<mesh position={[0, -0.12, 0]}>
				<sphereGeometry args={[0.08, 8, 6]} />
				<meshBasicMaterial ref={light} color={PALETTE.accent} toneMapped={false} />
			</mesh>
			{[
				[1, 1],
				[1, -1],
				[-1, 1],
				[-1, -1],
			].map(([sx, sz], i) => (
				<group key={i} position={[sx * 0.4, 0.05, sz * 0.4]}>
					<mesh material={darkMat}>
						<cylinderGeometry args={[0.04, 0.04, 0.1, 6]} />
					</mesh>
					<mesh
						ref={(m) => {
							rotors.current[i] = m;
						}}
						position={[0, 0.07, 0]}>
						<boxGeometry args={[0.42, 0.01, 0.05]} />
						<meshStandardMaterial color="#94a3b8" transparent opacity={0.6} />
					</mesh>
				</group>
			))}
		</group>
	);
};

const KIND = { waver: Waver, walker: Walker, drone: Drone };

const Npcs: React.FC<{ npcs: Npc[]; surface: Surface }> = ({ npcs, surface }) => (
	<>
		{npcs.map((n, i) => {
			const Model = KIND[n.kind];
			return <Model key={i} npc={n} surface={surface} />;
		})}
	</>
);

export default Npcs;
