import React, { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PATH_END_Z, PATH_START_Z } from "./zones";
import { pathX } from "./lib/terrain";
import { surfaceHeightFn } from "./lib/surface";
import { PALETTE, blendColor } from "./palette";
import { dayBlend } from "./state";

/** Half the width of the paved path, in metres */
export const PATH_HALF_WIDTH = 2.3;
const FROM_Z = PATH_START_Z - 4;
const TO_Z = PATH_END_Z + 4;
const STEP = 1; // metres between ribbon rows
const ACROSS = 6; // columns, so the ribbon follows the terrain's facets
const LIFT = 0.07;
const BEACON_EVERY = 16;

/** Unit vector pointing to the right of the walking direction (towards −z) */
const rightOf = (z: number) => {
	const dx = (pathX(z - 0.5) - pathX(z + 0.5)) / 1; // dx per metre walked towards −z
	const len = Math.hypot(dx, 1);
	// Walking direction (dx, −1); its right-hand side on the xz plane is (1, dx)
	return { x: 1 / len, z: dx / len };
};

const vertexShader = /* glsl */ `
	#include <common>
	#include <fog_pars_vertex>
	attribute vec2 aPath; // x: −1 … 1 across, y: metres along
	varying vec2 vPath;
	void main() {
		vPath = aPath;
		vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
		gl_Position = projectionMatrix * mvPosition;
		#include <fog_vertex>
	}
`;

const fragmentShader = /* glsl */ `
	#include <common>
	#include <fog_pars_fragment>
	uniform vec3 uStone;
	uniform vec3 uGap;
	uniform float uHalfWidth;
	varying vec2 vPath;

	float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

	void main() {
		// Running-bond pavers: rows along the path, every other row shifted
		vec2 p = vec2(vPath.x * uHalfWidth, vPath.y);
		float row = floor(p.y / 1.15);
		float shift = mod(row, 2.0) * 0.5;
		vec2 cell = vec2((p.x + uHalfWidth) / 1.15 + shift, p.y / 1.15);
		vec2 id = floor(cell);
		vec2 f = fract(cell);

		float gap = 1.0 - smoothstep(0.03, 0.08, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
		float tone = 0.82 + hash(id) * 0.3;
		vec3 col = mix(uStone * tone, uGap, gap);

		// Darker, worn edge where the stones meet the grass
		float edge = smoothstep(0.78, 1.0, abs(vPath.x));
		col = mix(col, uGap, edge * 0.7);

		gl_FragColor = vec4(col, 1.0);
		#include <colorspace_fragment>
		#include <fog_fragment>
	}
`;

interface PathProps {
	segments: number;
}

/** Paved trail along the valley floor, with glowing beacons on both sides */
const Path: React.FC<PathProps> = ({ segments }) => {
	const surface = surfaceHeightFn(segments);

	const geometry = useMemo(() => {
		const rows = Math.floor((FROM_Z - TO_Z) / STEP) + 1;
		const cols = ACROSS + 1;
		const pos = new Float32Array(rows * cols * 3);
		const path = new Float32Array(rows * cols * 2);
		const index: number[] = [];

		for (let r = 0; r < rows; r++) {
			const z = FROM_Z - r * STEP;
			const cx = pathX(z);
			const right = rightOf(z);
			for (let c = 0; c < cols; c++) {
				const t = (c / ACROSS) * 2 - 1;
				const x = cx + right.x * t * PATH_HALF_WIDTH;
				const zz = z + right.z * t * PATH_HALF_WIDTH;
				const i = r * cols + c;
				pos.set([x, surface(x, zz) + LIFT, zz], i * 3);
				path.set([t, r * STEP], i * 2);
			}
		}
		for (let r = 0; r < rows - 1; r++) {
			for (let c = 0; c < ACROSS; c++) {
				const a = r * cols + c;
				const b = a + cols;
				index.push(a, a + 1, b, b, a + 1, b + 1); // counter-clockwise seen from above
			}
		}

		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
		geo.setAttribute("aPath", new THREE.BufferAttribute(path, 2));
		geo.setIndex(index);
		geo.computeBoundingSphere();
		return geo;
	}, [surface]);

	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader,
				fragmentShader,
				fog: true,
				uniforms: {
					...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
					uStone: { value: new THREE.Color(PALETTE.pathStone) },
					uGap: { value: new THREE.Color(PALETTE.pathGap) },
					uHalfWidth: { value: PATH_HALF_WIDTH },
				},
				polygonOffset: true,
				polygonOffsetFactor: -2,
				polygonOffsetUnits: -2,
			}),
		[],
	);

	useFrame(() => {
		blendColor("pathStone", dayBlend.value, material.uniforms.uStone.value);
		blendColor("pathGap", dayBlend.value, material.uniforms.uGap.value);
	});

	// Beacons: a dark post with a cyan cap, alternating sides
	const beacons = useMemo(() => {
		const out: { x: number; y: number; z: number }[] = [];
		let side = 1;
		for (let z = FROM_Z - 10; z > TO_Z + 4; z -= BEACON_EVERY / 2) {
			const right = rightOf(z);
			const x = pathX(z) + right.x * side * (PATH_HALF_WIDTH + 0.45);
			const zz = z + right.z * side * (PATH_HALF_WIDTH + 0.45);
			out.push({ x, y: surface(x, zz), z: zz });
			side = -side;
		}
		return out;
	}, [surface]);

	const [postGeo, capGeo, postMat, capMat] = useMemo(
		() => [
			new THREE.CylinderGeometry(0.09, 0.14, 0.7, 6).translate(0, 0.35, 0),
			new THREE.OctahedronGeometry(0.12, 0).translate(0, 0.82, 0),
			new THREE.MeshStandardMaterial({ color: PALETTE.pathGap, flatShading: true, roughness: 0.8 }),
			new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false }),
		],
		[],
	);

	const setInstances = (mesh: THREE.InstancedMesh | null) => {
		if (!mesh) return;
		const m = new THREE.Matrix4();
		beacons.forEach((b, i) => mesh.setMatrixAt(i, m.makeTranslation(b.x, b.y, b.z)));
		mesh.instanceMatrix.needsUpdate = true;
		mesh.computeBoundingSphere();
	};

	useEffect(
		() => () => {
			geometry.dispose();
			material.dispose();
			[postGeo, capGeo, postMat, capMat].forEach((d) => d.dispose());
		},
		[geometry, material, postGeo, capGeo, postMat, capMat],
	);

	return (
		<group>
			<mesh geometry={geometry} material={material} />
			<instancedMesh ref={setInstances} args={[postGeo, postMat, beacons.length]} />
			<instancedMesh ref={setInstances} args={[capGeo, capMat, beacons.length]} />
		</group>
	);
};

export default Path;
