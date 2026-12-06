import React, { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Followable } from "./CameraRig";
import { TRAILS, TRAIL_HALF_WIDTH, hitTrail, type Trail } from "./lib/trails";
import { surfaceHeightFn } from "./lib/surface";
import { PALETTE, blendColor } from "./palette";
import { dayBlend, useWorld, viewBlend } from "./state";

/*
 * The side trails: loose gravel with small beacons on alternate sides. A
 * trail stays dark until the explorer first steps on it; then it lights up
 * outwards from that spot (edge glow and beacon caps turn cyan) and stays lit.
 */

const ACROSS = 4; // columns, so the ribbon follows the terrain's facets
const LIFT = 0.06;
const BEACON_EVERY = 11; // metres between beacons (alternating sides)
/** How fast the light runs along a trail once it's been stepped on, m/s */
const REVEAL_SPEED = 32;
/** Metres from the junction before stepping on a trail counts (not just crossing the main path) */
const TRIGGER_FROM = 7;

/** Unexplored: the light front sits behind the start */
const DARK = -20;

const ribbonVertex = /* glsl */ `
	#include <common>
	#include <fog_pars_vertex>
	attribute vec2 aPath; // x: −1 … 1 across, y: metres along
	attribute vec2 aRight; // unit vector across the trail, on the ground
	uniform float uView; // 0 exploring … 1 map view
	varying vec2 vPath;
	void main() {
		vPath = aPath;
		// From up high a 2.5 m trail is a hairline: widen and lift it in the map view
		vec3 p = position;
		p.xz += aRight * aPath.x * uView * 3.0;
		p.y += uView * 1.2;
		vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
		gl_Position = projectionMatrix * mvPosition;
		#include <fog_vertex>
	}
`;

const ribbonFragment = /* glsl */ `
	#include <common>
	#include <fog_pars_fragment>
	uniform vec3 uStone;
	uniform vec3 uGap;
	uniform vec3 uAccent;
	uniform float uHalfWidth;
	uniform float uFrom;
	uniform float uRadius;
	uniform float uTime;
	varying vec2 vPath;

	uniform float uView;

	float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

	/* One pebble per cell, of random size, shape and offset; .x coverage, .y tone */
	vec2 pebbles(vec2 p, float seed) {
		vec2 id = floor(p);
		vec2 f = fract(p) - 0.5;
		vec2 q = f - (vec2(hash(id + seed), hash(id + seed + 17.0)) - 0.5) * 0.45;
		float a = hash(id + seed + 9.0) * 6.2832;
		q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
		q.x *= 1.0 + hash(id + seed + 4.0) * 0.8;
		float r = 0.14 + hash(id + seed + 5.0) * 0.22;
		float keep = step(0.18, hash(id + seed + 11.0)); // some cells are bare
		return vec2((1.0 - smoothstep(r - 0.07, r, length(q))) * keep, 0.6 + hash(id + seed + 3.0) * 0.6);
	}

	void main() {
		// Loose gravel: two sizes of pebbles on a grid turned off the trail's axis
		vec2 p = mat2(0.83, -0.56, 0.56, 0.83) * vec2(vPath.x * uHalfWidth, vPath.y);
		vec2 small = pebbles(p / 0.22 + 0.37, 31.0);
		vec2 big = pebbles(p / 0.47, 0.0);
		vec3 dirt = uGap * (0.85 + 0.3 * hash(floor(p / 1.7)));
		vec3 col = mix(dirt, uStone * small.y * 0.75, small.x * 0.7);
		col = mix(col, uStone * big.y, big.x);

		// Soft, worn edges where the gravel meets the grass
		float side = abs(vPath.x);
		col = mix(col, uGap, smoothstep(0.7, 1.0, side) * 0.6);

		// Lit from where the explorer first stepped on, spreading both ways
		float lit = 1.0 - smoothstep(uRadius - 4.0, uRadius, abs(vPath.y - uFrom));
		float line = smoothstep(0.8, 0.9, side) * (1.0 - smoothstep(0.93, 1.0, side));
		float pulse = 0.65 + 0.35 * sin(vPath.y * 0.35 - uTime * 2.4);
		// The front itself flares as it passes
		float front = smoothstep(4.0, 0.0, abs(abs(vPath.y - uFrom) - uRadius)) * step(0.0, uRadius);
		col += uAccent * line * (lit * pulse * 0.9 + front * 1.4);
		col += uAccent * front * 0.08;

		// Map view: unexplored trails read as dim dashes, explored ones glow
		float dash = step(0.5, fract(vPath.y / 6.0));
		col = mix(col, mix(vec3(0.42, 0.5, 0.64) * (0.4 + 0.6 * dash), uAccent, lit), uView * 0.85);

		gl_FragColor = vec4(col, 1.0);
		#include <colorspace_fragment>
		#include <fog_fragment>
	}
`;

/* Beacon caps: dim until the light front reaches them */
const capVertex = /* glsl */ `
	#include <common>
	#include <fog_pars_vertex>
	attribute float aS;
	varying float vS;
	void main() {
		vS = aS;
		vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
		gl_Position = projectionMatrix * mvPosition;
		#include <fog_vertex>
	}
`;

const capFragment = /* glsl */ `
	#include <common>
	#include <fog_pars_fragment>
	uniform vec3 uDim;
	uniform vec3 uAccent;
	uniform float uFrom;
	uniform float uRadius;
	uniform float uTime;
	varying float vS;
	void main() {
		float lit = 1.0 - smoothstep(uRadius - 3.0, uRadius, abs(vS - uFrom));
		float breathe = 0.55 + 0.45 * sin(uTime * 1.1 + vS * 0.2);
		vec3 col = mix(uDim * (0.7 + 0.3 * breathe), uAccent, lit);
		gl_FragColor = vec4(col, 1.0);
		#include <colorspace_fragment>
		#include <fog_fragment>
	}
`;

/** Unit vector to the right of the walking direction at point i */
const rightAt = (pts: Trail["points"], i: number) => {
	const a = pts[Math.max(0, i - 1)];
	const b = pts[Math.min(pts.length - 1, i + 1)];
	const tx = b.x - a.x;
	const tz = b.z - a.z;
	const len = Math.hypot(tx, tz) || 1;
	return { x: -tz / len, z: tx / len };
};

interface TrailMeshProps {
	trail: Trail;
	surface: (x: number, z: number) => number;
	postGeo: THREE.BufferGeometry;
	capGeo: THREE.BufferGeometry;
	postMat: THREE.Material;
}

const TrailMesh: React.FC<TrailMeshProps> = ({ trail, surface, postGeo, capGeo, postMat }) => {
	const geometry = useMemo(() => {
		const pts = trail.points;
		const cols = ACROSS + 1;
		const pos = new Float32Array(pts.length * cols * 3);
		const path = new Float32Array(pts.length * cols * 2);
		const rights = new Float32Array(pts.length * cols * 2);
		const index: number[] = [];
		pts.forEach((pt, r) => {
			const right = rightAt(pts, r);
			for (let c = 0; c < cols; c++) {
				const t = (c / ACROSS) * 2 - 1;
				const x = pt.x + right.x * t * TRAIL_HALF_WIDTH;
				const z = pt.z + right.z * t * TRAIL_HALF_WIDTH;
				const i = r * cols + c;
				pos.set([x, surface(x, z) + LIFT, z], i * 3);
				path.set([t, pt.s], i * 2);
				rights.set([right.x, right.z], i * 2);
			}
		});
		for (let r = 0; r < pts.length - 1; r++) {
			for (let c = 0; c < ACROSS; c++) {
				const a = r * cols + c;
				const b = a + cols;
				// Columns run to the right of the walking direction: counter-clockwise seen from above
				index.push(a, a + 1, b, b, a + 1, b + 1);
			}
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
		geo.setAttribute("aPath", new THREE.BufferAttribute(path, 2));
		geo.setAttribute("aRight", new THREE.BufferAttribute(rights, 2));
		geo.setIndex(index);
		geo.computeBoundingSphere();
		return geo;
	}, [trail, surface]);

	const reveal = useMemo(() => ({ from: { value: 0 }, radius: { value: DARK }, time: { value: 0 }, view: { value: 0 } }), []);

	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader: ribbonVertex,
				fragmentShader: ribbonFragment,
				fog: true,
				uniforms: {
					...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
					uStone: { value: new THREE.Color(PALETTE.pathStone) },
					uGap: { value: new THREE.Color(PALETTE.pathGap) },
					uAccent: { value: new THREE.Color(PALETTE.accent) },
					uHalfWidth: { value: TRAIL_HALF_WIDTH },
					uFrom: reveal.from,
					uRadius: reveal.radius,
					uTime: reveal.time,
					uView: reveal.view,
				},
				// Under the main path where they meet (the path uses −2)
				polygonOffset: true,
				polygonOffsetFactor: -1,
				polygonOffsetUnits: -1,
			}),
		[reveal],
	);

	const capMat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader: capVertex,
				fragmentShader: capFragment,
				fog: true,
				uniforms: {
					...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
					uDim: { value: new THREE.Color("#3b4a6b") },
					uAccent: { value: new THREE.Color(PALETTE.accent) },
					uFrom: reveal.from,
					uRadius: reveal.radius,
					uTime: reveal.time,
				},
			}),
		[reveal],
	);

	// Beacons alternate sides; none right at the junction or the far end
	const beacons = useMemo(() => {
		const out: { x: number; y: number; z: number; s: number }[] = [];
		const pts = trail.points;
		let side = 1;
		for (let s = 10; s < trail.length - 4; s += BEACON_EVERY) {
			const i = Math.round(s / (pts[1].s - pts[0].s));
			const pt = pts[Math.min(i, pts.length - 1)];
			const right = rightAt(pts, i);
			const x = pt.x + right.x * side * (TRAIL_HALF_WIDTH + 0.35);
			const z = pt.z + right.z * side * (TRAIL_HALF_WIDTH + 0.35);
			out.push({ x, y: surface(x, z), z, s: pt.s });
			side = -side;
		}
		return out;
	}, [trail, surface]);

	const setPosts = (mesh: THREE.InstancedMesh | null) => {
		if (!mesh) return;
		const m = new THREE.Matrix4();
		beacons.forEach((b, i) => mesh.setMatrixAt(i, m.makeTranslation(b.x, b.y, b.z)));
		mesh.instanceMatrix.needsUpdate = true;
		mesh.computeBoundingSphere();
	};

	const setCaps = (mesh: THREE.InstancedMesh | null) => {
		if (!mesh) return;
		setPosts(mesh);
		mesh.geometry.setAttribute("aS", new THREE.InstancedBufferAttribute(new Float32Array(beacons.map((b) => b.s)), 1));
	};

	// Each trail gets its own copy of the cap geometry (it carries a per-trail attribute)
	const capGeoOwn = useMemo(() => capGeo.clone(), [capGeo]);

	useFrame(({ clock }, delta) => {
		const t = dayBlend.value;
		blendColor("trailStone", t, material.uniforms.uStone.value);
		blendColor("trailGap", t, material.uniforms.uGap.value);
		reveal.time.value = clock.elapsedTime;
		reveal.view.value = viewBlend.value;

		const at = useWorld.getState().explored[trail.id];
		if (at === undefined) {
			reveal.radius.value = DARK;
		} else {
			if (reveal.radius.value < 0) {
				reveal.from.value = at;
				reveal.radius.value = 0;
			}
			// Runs on past both ends, then holds (the front's flare is gone by then)
			const full = trail.length + 12;
			reveal.radius.value = Math.min(full, reveal.radius.value + delta * REVEAL_SPEED);
		}
	});

	useEffect(
		() => () => {
			geometry.dispose();
			material.dispose();
			capMat.dispose();
			capGeoOwn.dispose();
		},
		[geometry, material, capMat, capGeoOwn],
	);

	return (
		<group>
			<mesh geometry={geometry} material={material} />
			<instancedMesh ref={setPosts} args={[postGeo, postMat, beacons.length]} />
			<instancedMesh ref={setCaps} args={[capGeoOwn, capMat, beacons.length]} />
		</group>
	);
};

/** Marks a trail explored the first time the explorer walks (or drives) on it */
const TrailTriggers: React.FC<{ follow: React.RefObject<Followable | null> }> = ({ follow }) => {
	useFrame(() => {
		const p = follow.current?.currPos;
		if (!p || (p.x === 0 && p.y === 0 && p.z === 0)) return;
		const world = useWorld.getState();
		for (const trail of TRAILS) {
			if (trail.id in world.explored) continue;
			const hit = hitTrail(trail, p.x, p.z, TRAIL_HALF_WIDTH + 1.5);
			if (hit && hit.d < TRAIL_HALF_WIDTH + 1.5 && (trail.ring || hit.s > TRIGGER_FROM)) world.explore(trail.id, hit.s);
		}
	});
	return null;
};

interface TrailsProps {
	segments: number;
	follow: React.RefObject<Followable | null>;
}

const Trails: React.FC<TrailsProps> = ({ segments, follow }) => {
	const surface = surfaceHeightFn(segments);

	const [postGeo, capGeo, postMat] = useMemo(
		() => [
			new THREE.CylinderGeometry(0.06, 0.1, 0.5, 5).translate(0, 0.25, 0),
			new THREE.OctahedronGeometry(0.09, 0).translate(0, 0.6, 0),
			new THREE.MeshStandardMaterial({ color: PALETTE.pathGap, flatShading: true, roughness: 0.8 }),
		],
		[],
	);

	useEffect(
		() => () => {
			[postGeo, capGeo, postMat].forEach((d) => d.dispose());
		},
		[postGeo, capGeo, postMat],
	);

	return (
		<group>
			{TRAILS.map((trail) => (
				<TrailMesh key={trail.id} trail={trail} surface={surface} postGeo={postGeo} capGeo={capGeo} postMat={postMat} />
			))}
			<TrailTriggers follow={follow} />
		</group>
	);
};

export default Trails;
