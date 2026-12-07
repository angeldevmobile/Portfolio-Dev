import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PALETTE } from "../palette";

/*
 * The quadcopter shared by the explorer drone and the drones that fly about
 * the world. The fixed parts are merged into one geometry per material, so a
 * whole drone is about a dozen draw calls: the fleet stays cheap.
 * Drawn about 1.3 m across, facing +z.
 */

/** Rotor hubs (x, z) */
export const ROTORS: [number, number][] = [
	[0.46, 0.46],
	[-0.46, 0.46],
	[0.46, -0.46],
	[-0.46, -0.46],
];

const placed = (geo: THREE.BufferGeometry, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]) => {
	const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1));
	const g = geo.index ? geo.toNonIndexed() : geo;
	if (g !== geo) geo.dispose();
	g.applyMatrix4(m);
	return g;
};

const merged = (parts: THREE.BufferGeometry[]) => {
	const g = mergeGeometries(parts);
	parts.forEach((p) => p.dispose());
	return g;
};

type Parts = Record<"shell" | "trim" | "screen" | "accent" | "warm" | "blur" | "blades", THREE.BufferGeometry>;
let parts: Parts | null = null;

/** Built once, kept for the page's life (shared by every drone) */
const droneParts = (): Parts => {
	if (parts) return parts;
	const shell: THREE.BufferGeometry[] = [placed(new RoundedBoxGeometry(0.62, 0.26, 0.7, 3, 0.1), [0, 0, 0])];
	const trim: THREE.BufferGeometry[] = [
		placed(new RoundedBoxGeometry(0.46, 0.08, 0.5, 2, 0.03), [0, -0.15, 0]),
		placed(new THREE.CylinderGeometry(0.008, 0.012, 0.24, 5), [0.17, 0.25, -0.12]),
	];
	const accent: THREE.BufferGeometry[] = [
		placed(new THREE.CapsuleGeometry(0.022, 0.035, 3, 8), [-0.09, 0.015, 0.373]),
		placed(new THREE.CapsuleGeometry(0.022, 0.035, 3, 8), [0.09, 0.015, 0.373]),
		placed(new THREE.BoxGeometry(0.3, 0.025, 0.01), [0, 0.03, -0.355]),
		placed(new THREE.SphereGeometry(0.028, 8, 6), [0.17, 0.38, -0.12]),
	];
	const blur: THREE.BufferGeometry[] = [];
	for (const [x, z] of ROTORS) {
		trim.push(placed(new THREE.BoxGeometry(0.06, 0.05, Math.hypot(x, z)), [x / 2, 0.04, z / 2], [0, Math.atan2(x, z), 0]));
		shell.push(placed(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), [x, 0.06, z]));
		trim.push(placed(new THREE.TorusGeometry(0.25, 0.014, 6, 28), [x, 0.1, z], [Math.PI / 2, 0, 0]));
		accent.push(placed(new THREE.TorusGeometry(0.25, 0.005, 4, 28), [x, 0.1, z], [Math.PI / 2, 0, 0]));
		blur.push(placed(new THREE.CircleGeometry(0.23, 24), [x, 0.13, z], [-Math.PI / 2, 0, 0]));
	}
	// Landing skids
	for (const x of [-0.2, 0.2]) {
		trim.push(placed(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 6), [x, -0.3, 0], [Math.PI / 2, 0, 0]));
		for (const z of [-0.15, 0.15]) trim.push(placed(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 5), [x, -0.22, z]));
	}
	parts = {
		shell: merged(shell),
		trim: merged(trim),
		screen: placed(new RoundedBoxGeometry(0.44, 0.17, 0.04, 2, 0.03), [0, 0.01, 0.35]),
		accent: merged(accent),
		warm: placed(new THREE.SphereGeometry(0.025, 8, 6), [0, 0.14, -0.22]),
		blur: merged(blur),
		// Two crossed blades, spun as one piece
		blades: merged([placed(new THREE.BoxGeometry(0.44, 0.008, 0.04), [0, 0, 0]), placed(new THREE.BoxGeometry(0.44, 0.008, 0.04), [0, 0, 0], [0, Math.PI / 2, 0])]),
	};
	return parts;
};

/** Materials every drone shares (also kept for the page's life) */
const shared = {
	trim: new THREE.MeshStandardMaterial({ color: "#5b6c9e", metalness: 0.6, roughness: 0.32 }),
	screen: new THREE.MeshStandardMaterial({ color: "#05070f", metalness: 0.2, roughness: 0.15 }),
	accent: new THREE.MeshStandardMaterial({ color: PALETTE.accent, emissive: PALETTE.accent, emissiveIntensity: 2.2, toneMapped: false }),
	warm: new THREE.MeshStandardMaterial({ color: "#fb7185", emissive: "#fb7185", emissiveIntensity: 1.8, toneMapped: false }),
	blade: new THREE.MeshStandardMaterial({ color: "#c7d2fe", metalness: 0.3, roughness: 0.5 }),
	blur: new THREE.MeshBasicMaterial({ color: "#a5f3fc", transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }),
};

/** One body colour per tint, shared by drones of that colour */
const shells = new Map<string, THREE.MeshStandardMaterial>();
const shellFor = (tint: string) => {
	let m = shells.get(tint);
	if (!m) {
		m = new THREE.MeshStandardMaterial({ color: tint, metalness: 0.45, roughness: 0.4 });
		shells.set(tint, m);
	}
	return m;
};

/** Spins the rotors (alternate ones turn the other way) */
export const spinRotors = (rotors: (THREE.Object3D | null)[], angle: number) => {
	rotors.forEach((g, i) => {
		if (g) g.rotation.y = (i % 2 ? -1 : 1) * angle + i;
	});
};

interface Props {
	/** Body colour */
	tint?: string;
	rotors: React.RefObject<(THREE.Object3D | null)[]>;
	castShadow?: boolean;
}

export const DroneBody: React.FC<Props> = ({ tint = "#34477e", rotors, castShadow = false }) => {
	const p = useMemo(droneParts, []);
	const shell = shellFor(tint);
	return (
		<group>
			<mesh geometry={p.shell} material={shell} castShadow={castShadow} />
			<mesh geometry={p.trim} material={shared.trim} />
			<mesh geometry={p.screen} material={shared.screen} />
			<mesh geometry={p.accent} material={shared.accent} />
			<mesh geometry={p.warm} material={shared.warm} />
			<mesh geometry={p.blur} material={shared.blur} />
			{ROTORS.map(([x, z], i) => (
				<mesh
					key={i}
					geometry={p.blades}
					material={shared.blade}
					position={[x, 0.13, z]}
					ref={(m) => {
						rotors.current[i] = m;
					}}
				/>
			))}
		</group>
	);
};
