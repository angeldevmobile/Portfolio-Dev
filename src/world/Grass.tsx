import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { createNoise2D } from "simplex-noise";
import type { Followable } from "./CameraRig";
import { PATH_END_Z, PATH_START_Z } from "./zones";
import { mulberry32, pathX, smoothstep } from "./lib/terrain";
import { surfaceHeightFn } from "./lib/surface";
import { PATH_HALF_WIDTH } from "./Path";
import { TRAILS, TRAIL_HALF_WIDTH, onTrail } from "./lib/trails";
import { PALETTE, blendColor } from "./palette";
import { dayBlend } from "./state";

/** How far from the path centre grass may grow */
const SPREAD = 34;
/** Share of the blades that grow along the side trails, and how far from them */
const TRAIL_SHARE = 0.22;
const TRAIL_SPREAD = 12;

const vertexShader = /* glsl */ `
	#include <common>
	#include <fog_pars_vertex>
	uniform float uTime;
	uniform vec3 uPlayer;
	attribute float aRand;
	varying float vH;
	varying float vRand;

	void main() {
		float h = position.y; // 0 at the root, 1 at the tip
		vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);

		// Wind: two waves rolling across the valley, bending the top more than the root
		float wind = sin(uTime * 1.4 + world.x * 0.28 + world.z * 0.21) * 0.6
			+ sin(uTime * 2.6 + world.x * 0.9 + aRand * 6.0) * 0.25;
		float bend = h * h;
		world.x += wind * 0.22 * bend;
		world.z += wind * 0.1 * bend;

		// Parts around the explorer
		vec2 away = world.xz - uPlayer.xz;
		float dist = length(away);
		float push = (1.0 - smoothstep(0.4, 1.8, dist)) * bend;
		world.xz += away / max(dist, 0.001) * push * 0.8;
		world.y -= push * 0.35;

		vH = h;
		vRand = aRand;
		vec4 mvPosition = viewMatrix * world;
		gl_Position = projectionMatrix * mvPosition;
		#include <fog_vertex>
	}
`;

const fragmentShader = /* glsl */ `
	#include <common>
	#include <fog_pars_fragment>
	uniform float uTime;
	uniform vec3 uBase;
	uniform vec3 uTip;
	uniform vec3 uGlow;
	varying float vH;
	varying float vRand;

	void main() {
		vec3 col = mix(uBase, uTip * (0.75 + vRand * 0.5), pow(vH, 1.4));

		// About one blade in six has a bioluminescent tip that breathes slowly
		float glows = step(0.83, vRand);
		float breathe = 0.45 + 0.55 * sin(uTime * 1.3 + vRand * 40.0);
		col += uGlow * glows * smoothstep(0.6, 1.0, vH) * breathe;

		gl_FragColor = vec4(col, 1.0);
		#include <colorspace_fragment>
		#include <fog_fragment>
	}
`;

interface GrassProps {
	segments: number;
	count: number;
	player: React.RefObject<Followable | null>;
	blocked: (x: number, z: number) => boolean;
}

/** Clumps of grass along the valley floor, kept off the paved path */
const Grass: React.FC<GrassProps> = ({ segments, count, player, blocked }) => {
	const surface = surfaceHeightFn(segments);

	const geometry = useMemo(() => {
		// One tapered blade, 0..1 tall; instances scale it
		const geo = new THREE.BufferGeometry();
		geo.setAttribute(
			"position",
			new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.5, 0, 0.32, 0.5, 0, 0, 1, 0]), 3),
		);
		geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
		return geo;
	}, []);

	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader,
				fragmentShader,
				side: THREE.DoubleSide,
				fog: true,
				uniforms: {
					...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
					uTime: { value: 0 },
					uPlayer: { value: new THREE.Vector3(0, -999, 0) },
					uBase: { value: new THREE.Color(PALETTE.grassBase) },
					uTip: { value: new THREE.Color(PALETTE.grassTip) },
					uGlow: { value: new THREE.Color(PALETTE.accent).multiplyScalar(0.55) },
				},
			}),
		[],
	);

	const { matrices, rands, placed } = useMemo(() => {
		const rng = mulberry32(4242);
		const patches = createNoise2D(mulberry32(777));
		const matrices = new Float32Array(count * 16);
		const rands = new Float32Array(count);
		const m = new THREE.Matrix4();
		const q = new THREE.Quaternion();
		const e = new THREE.Euler();
		const p = new THREE.Vector3();
		const s = new THREE.Vector3();

		// Most blades line the main valley; the rest follow the side trails
		const trailShare = Math.floor(count * TRAIL_SHARE);
		const totalLength = TRAILS.reduce((sum, t) => sum + t.length, 0);

		let placed = 0;
		for (let tries = 0; placed < count && tries < count * 12; tries++) {
			let x: number;
			let z: number;
			let density: number;
			if (placed < count - trailShare) {
				z = PATH_END_Z + 2 + rng() * (PATH_START_Z - PATH_END_Z + 6);
				const offset = (rng() * 2 - 1) * SPREAD;
				const side = Math.abs(offset);
				if (side < PATH_HALF_WIDTH + 0.35) continue;
				x = pathX(z) + offset;
				if (onTrail(x, z, 0.3)) continue;

				// Clumps from noise, thinning out towards the slopes
				density =
					smoothstep(-0.3, 0.3, patches(x * 0.05, z * 0.05)) * (1 - smoothstep(14, SPREAD, side)) +
					(1 - smoothstep(PATH_HALF_WIDTH + 0.4, PATH_HALF_WIDTH + 2.2, side)) * 0.6; // fringe along the path
			} else {
				// A point along the whole network, chosen by length so long trails get more
				let along = rng() * totalLength;
				const trail = TRAILS.find((t) => (along -= t.length) < 0) ?? TRAILS[TRAILS.length - 1];
				const pts = trail.points;
				const i = 1 + Math.floor(rng() * (pts.length - 2));
				const tx = pts[i + 1].x - pts[i - 1].x;
				const tz = pts[i + 1].z - pts[i - 1].z;
				const len = Math.hypot(tx, tz) || 1;
				const offset = (rng() * 2 - 1) * TRAIL_SPREAD;
				const side = Math.abs(offset);
				if (side < TRAIL_HALF_WIDTH + 0.3) continue;
				x = pts[i].x + (-tz / len) * offset;
				z = pts[i].z + (tx / len) * offset;
				// Not over the main path where a trail leaves it
				if (Math.abs(x - pathX(z)) < PATH_HALF_WIDTH + 0.35 && z < PATH_START_Z && z > PATH_END_Z) continue;
				if (onTrail(x, z, 0.3)) continue;
				density =
					smoothstep(-0.3, 0.3, patches(x * 0.05, z * 0.05)) * (1 - smoothstep(4, TRAIL_SPREAD, side)) +
					(1 - smoothstep(TRAIL_HALF_WIDTH + 0.3, TRAIL_HALF_WIDTH + 1.6, side)) * 0.6;
			}
			if (rng() > density) continue;

			if (blocked(x, z)) continue;
			const y = surface(x, z);
			const slope = Math.hypot(surface(x + 0.6, z) - y, surface(x, z + 0.6) - y) / 0.6;
			if (slope > 0.55) continue;

			const height = (0.45 + rng() * 0.65) * (0.65 + Math.min(1, density) * 0.45);
			p.set(x, y - 0.05, z);
			e.set((rng() - 0.5) * 0.35, rng() * Math.PI * 2, (rng() - 0.5) * 0.35);
			q.setFromEuler(e);
			s.set(0.09 + rng() * 0.08, height, 1);
			m.compose(p, q, s).toArray(matrices, placed * 16);
			rands[placed] = rng();
			placed++;
		}
		return { matrices, rands, placed };
	}, [count, surface, blocked]);

	const setup = (mesh: THREE.InstancedMesh | null) => {
		if (!mesh) return;
		(mesh.instanceMatrix.array as Float32Array).set(matrices);
		mesh.instanceMatrix.needsUpdate = true;
		mesh.count = placed;
		geometry.setAttribute("aRand", new THREE.InstancedBufferAttribute(rands, 1));
		mesh.computeBoundingSphere();
	};

	const glow = useMemo(() => new THREE.Color(PALETTE.accent).multiplyScalar(0.55), []);

	useFrame(({ clock }) => {
		const u = material.uniforms;
		u.uTime.value = clock.elapsedTime;
		const t = dayBlend.value;
		blendColor("grassBase", t, u.uBase.value);
		blendColor("grassTip", t, u.uTip.value);
		// Bioluminescence only shows at night
		u.uGlow.value.copy(glow).multiplyScalar(1 - t);
		const pos = player.current?.currPos;
		if (pos) material.uniforms.uPlayer.value.copy(pos);
	});

	useEffect(
		() => () => {
			geometry.dispose();
			material.dispose();
		},
		[geometry, material],
	);

	return <instancedMesh ref={setup} args={[geometry, material, count]} frustumCulled={false} />;
};

export default Grass;
