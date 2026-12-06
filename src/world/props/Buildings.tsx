import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { Building } from "../layout";
import { PALETTE } from "../palette";

/*
 * Low-poly modern town. Blue-grey walls like the mountains, warm windows for
 * life at night, and cyan only on the tech details (LED strips, beacons).
 */
const wallMat = new THREE.MeshStandardMaterial({ color: "#3a4766", flatShading: true, roughness: 0.75 });
const wallLightMat = new THREE.MeshStandardMaterial({ color: "#56658a", flatShading: true, roughness: 0.7 });
const trimMat = new THREE.MeshStandardMaterial({ color: "#1a2134", flatShading: true, roughness: 0.6, metalness: 0.3 });
const glassMat = new THREE.MeshStandardMaterial({ color: "#0b1222", roughness: 0.1, metalness: 0.8 });
const windowMat = new THREE.MeshBasicMaterial({ color: "#ffc98a", toneMapped: false });
const windowDimMat = new THREE.MeshBasicMaterial({ color: "#7a5a3a", toneMapped: false });
const accentMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });
const panelMat = new THREE.MeshStandardMaterial({ color: "#13203d", roughness: 0.3, metalness: 0.7 });

interface ModelProps {
	b: Building;
	/** Porch lights: each point light costs every lit material, so high quality only */
	lights: boolean;
}

/** Dark stone base reaching down into the slope, so nothing floats */
const Plinth: React.FC<{ hw: number; hd: number; depth: number }> = ({ hw, hd, depth }) => (
	<mesh position={[0, -depth / 2, 0]} material={trimMat}>
		<boxGeometry args={[hw * 2 + 0.4, depth, hd * 2 + 0.4]} />
	</mesh>
);

const House: React.FC<ModelProps> = ({ b, lights }) => {
	const lit = b.seed % 2 > 0.6;
	return (
		<group>
			{/* Two offset volumes: a modern split-level */}
			<mesh position={[0, 1.4, 0]} material={wallMat}>
				<boxGeometry args={[4.6, 2.8, 4.2]} />
			</mesh>
			<mesh position={[-0.7, 3.3, -0.4]} material={wallLightMat}>
				<boxGeometry args={[3, 1.4, 3.2]} />
			</mesh>
			{/* Roof slabs */}
			<mesh position={[0, 2.86, 0]} material={trimMat}>
				<boxGeometry args={[4.9, 0.14, 4.5]} />
			</mesh>
			<mesh position={[-0.7, 4.06, -0.4]} material={trimMat}>
				<boxGeometry args={[3.3, 0.14, 3.5]} />
			</mesh>
			{/* Solar panel on the lower roof */}
			<mesh position={[1.4, 3.1, 0.6]} rotation={[-0.35, 0, 0]} material={panelMat}>
				<boxGeometry args={[1.4, 0.06, 1.8]} />
			</mesh>
			{/* Front: big window, door, upstairs window */}
			<mesh position={[1.1, 1.35, 2.11]} material={windowMat}>
				<planeGeometry args={[1.8, 1.3]} />
			</mesh>
			<mesh position={[-1.2, 0.95, 2.11]} material={glassMat}>
				<planeGeometry args={[0.9, 1.9]} />
			</mesh>
			<mesh position={[-1.2, 2.02, 2.12]} material={accentMat}>
				<planeGeometry args={[0.9, 0.05]} />
			</mesh>
			<mesh position={[-0.7, 3.3, 1.21]} material={lit ? windowMat : windowDimMat}>
				<planeGeometry args={[1.8, 0.6]} />
			</mesh>
			{/* Side window */}
			<mesh position={[2.31, 1.5, -0.5]} rotation={[0, Math.PI / 2, 0]} material={windowDimMat}>
				<planeGeometry args={[1.2, 0.9]} />
			</mesh>
			{/* Porch light */}
			{lights && <pointLight position={[0, 1.6, 3.2]} color="#ffc98a" intensity={5} distance={7} decay={2} />}
		</group>
	);
};

const Tower: React.FC<ModelProps> = ({ b }) => {
	const dish = useRef<THREE.Group>(null);
	const beacon = useRef<THREE.MeshBasicMaterial>(null);
	useFrame(({ clock }) => {
		const t = clock.elapsedTime + b.seed;
		if (dish.current) dish.current.rotation.y = t * 0.6;
		beacon.current?.color.set(Math.sin(t * 3) > 0.3 ? PALETTE.accent : "#0b3a44");
	});
	const floors = [0, 1, 2, 3];
	return (
		<group>
			<mesh position={[0, 5.5, 0]} material={wallMat}>
				<boxGeometry args={[3.4, 11, 3.4]} />
			</mesh>
			{/* Window bands, a few lit */}
			{floors.map((f) => (
				<mesh key={f} position={[0, 2 + f * 2.5, 1.71]} material={(f + Math.floor(b.seed)) % 3 === 0 ? windowDimMat : windowMat}>
					<planeGeometry args={[2.6, 0.8]} />
				</mesh>
			))}
			{floors.map((f) => (
				<mesh key={`s${f}`} position={[1.71, 2 + f * 2.5, 0]} rotation={[0, Math.PI / 2, 0]} material={f % 2 ? windowMat : windowDimMat}>
					<planeGeometry args={[2.6, 0.8]} />
				</mesh>
			))}
			{/* Cyan LED strips up two corners */}
			{[-1, 1].map((s) => (
				<mesh key={s} position={[s * 1.72, 5.5, 1.72]} material={accentMat}>
					<boxGeometry args={[0.07, 11, 0.07]} />
				</mesh>
			))}
			{/* Roof deck, antenna mast with a blinking beacon, rotating dish */}
			<mesh position={[0, 11.1, 0]} material={trimMat}>
				<boxGeometry args={[3.7, 0.2, 3.7]} />
			</mesh>
			<mesh position={[0.9, 12.6, -0.9]} material={trimMat}>
				<cylinderGeometry args={[0.05, 0.09, 3, 6]} />
			</mesh>
			<mesh position={[0.9, 14.15, -0.9]}>
				<sphereGeometry args={[0.13, 10, 8]} />
				<meshBasicMaterial ref={beacon} color={PALETTE.accent} toneMapped={false} />
			</mesh>
			<group ref={dish} position={[-0.6, 11.6, 0.4]}>
				<mesh position={[0, 0.3, 0]} material={trimMat}>
					<cylinderGeometry args={[0.06, 0.06, 0.6, 6]} />
				</mesh>
				<mesh position={[0, 0.75, 0.15]} rotation={[-0.9, 0, 0]} material={wallLightMat}>
					<sphereGeometry args={[0.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 3]} />
				</mesh>
			</group>
			{/* Entrance */}
			<mesh position={[0, 1, 1.71]} material={glassMat}>
				<planeGeometry args={[1.2, 2]} />
			</mesh>
		</group>
	);
};

const Dome: React.FC<ModelProps> = ({ b, lights }) => {
	const ring = useRef<THREE.MeshBasicMaterial>(null);
	useFrame(({ clock }) => {
		if (ring.current) ring.current.opacity = 0.55 + Math.sin(clock.elapsedTime * 1.5 + b.seed) * 0.3;
	});
	return (
		<group>
			<mesh position={[0, 0.3, 0]} material={trimMat}>
				<cylinderGeometry args={[3.1, 3.2, 0.6, 16]} />
			</mesh>
			<mesh position={[0, 0.6, 0]} material={wallLightMat}>
				<sphereGeometry args={[2.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
			</mesh>
			{/* Glowing seam around the dome */}
			<mesh position={[0, 1.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
				<torusGeometry args={[2.72, 0.05, 6, 40]} />
				<meshBasicMaterial ref={ring} color={PALETTE.accent} transparent toneMapped={false} />
			</mesh>
			{/* Skylight */}
			<mesh position={[0, 3.45, 0]} material={windowMat}>
				<cylinderGeometry args={[0.55, 0.7, 0.2, 10]} />
			</mesh>
			{/* Entrance tunnel */}
			<mesh position={[0, 1.1, 2.7]} material={wallMat}>
				<boxGeometry args={[1.6, 1.8, 1.4]} />
			</mesh>
			<mesh position={[0, 1, 3.41]} material={windowMat}>
				<planeGeometry args={[0.9, 1.5]} />
			</mesh>
			{lights && <pointLight position={[0, 1.4, 4.4]} color="#ffc98a" intensity={4} distance={6} decay={2} />}
		</group>
	);
};

const Kiosk: React.FC<ModelProps> = ({ b }) => {
	const screen = useRef<THREE.MeshBasicMaterial>(null);
	useFrame(({ clock }) => {
		const t = clock.elapsedTime + b.seed;
		if (screen.current) screen.current.opacity = 0.6 + Math.sin(t * 9) * 0.05 + (Math.sin(t * 0.7) > 0.95 ? -0.4 : 0);
	});
	return (
		<group>
			<RoundedBox args={[2.2, 1.1, 1.6]} radius={0.12} position={[0, 0.55, 0]} material={wallLightMat} />
			<mesh position={[0, 1.12, 0.81]} material={accentMat}>
				<boxGeometry args={[2.2, 0.04, 0.02]} />
			</mesh>
			{/* Canopy on two posts */}
			{[-1, 1].map((s) => (
				<mesh key={s} position={[s * 0.95, 1.7, -0.6]} material={trimMat}>
					<cylinderGeometry args={[0.05, 0.05, 1.4, 6]} />
				</mesh>
			))}
			<mesh position={[0, 2.45, 0]} rotation={[0.12, 0, 0]} material={trimMat}>
				<boxGeometry args={[2.6, 0.1, 2]} />
			</mesh>
			{/* Floating holo screen */}
			<mesh position={[0, 1.75, 0.2]} rotation={[-0.1, 0, 0]}>
				<planeGeometry args={[1.4, 0.8]} />
				<meshBasicMaterial ref={screen} color={PALETTE.accent} transparent opacity={0.6} side={THREE.DoubleSide} toneMapped={false} />
			</mesh>
		</group>
	);
};

const KIND = { house: House, tower: Tower, dome: Dome, kiosk: Kiosk };

/** All the town's buildings, each with a box collider */
const Buildings: React.FC<{ buildings: Building[]; lights: boolean }> = ({ buildings, lights }) => (
	<>
		{buildings.map((b, i) => {
			const Model = KIND[b.kind];
			return (
				<RigidBody key={i} type="fixed" colliders={false} position={[b.x, b.y, b.z]} rotation={[0, b.rotY, 0]}>
					<CuboidCollider args={[b.hw + 0.2, b.h / 2, b.hd + 0.2]} position={[0, b.h / 2, 0]} />
					<Plinth hw={b.hw} hd={b.hd} depth={b.y - b.floor} />
					<Model b={b} lights={lights} />
				</RigidBody>
			);
		})}
	</>
);

export default Buildings;
