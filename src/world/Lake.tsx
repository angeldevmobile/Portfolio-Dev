import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { Followable } from "./CameraRig";
import { LAKE, PIER, inLake, onPier } from "./lib/lake";
import { TRAILS, TRAIL_HALF_WIDTH } from "./lib/trails";
import { MAP_FADE, NEAR_FADE, makeMaterial, ribbon } from "./DataRivers";
import { PALETTE } from "./palette";
import { dayBlend, viewBlend } from "./state";

/*
 * The data lake: dark water that mirrors the stars, glows cyan at the shore
 * and ripples round the explorer; schools of glowing "data fish" that scatter
 * when you come close; a pier with the stats terminal at its end; a circuit
 * with lamps and benches; and a data river that runs down the trail into it.
 */

const MOON_DIR = new THREE.Vector3(-0.82, 0.42, -0.2).normalize();

const waterVertex = /* glsl */ `
	#include <common>
	#include <fog_pars_vertex>
	attribute float aDepth; // metres of water above the rendered lake bed
	varying vec3 vWorld;
	varying float vDepth;
	void main() {
		vDepth = aDepth;
		vec4 world = modelMatrix * vec4(position, 1.0);
		vWorld = world.xyz;
		vec4 mvPosition = viewMatrix * world;
		gl_Position = projectionMatrix * mvPosition;
		#include <fog_vertex>
	}
`;

const waterFragment = /* glsl */ `
	#include <common>
	#include <fog_pars_fragment>
	uniform float uTime;
	uniform float uDay;
	uniform float uRadius;
	uniform float uNear;
	uniform vec2 uCenter;
	uniform vec2 uPlayer;
	uniform vec3 uDeepN;
	uniform vec3 uDeepD;
	uniform vec3 uSkyN;
	uniform vec3 uSkyD;
	uniform vec3 uAccent;
	uniform vec3 uSun;
	uniform vec3 uSunDir;
	varying vec3 vWorld;
	varying float vDepth;

	float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

	void main() {
		vec2 rel = vWorld.xz - uCenter;
		float r = length(rel) / uRadius;
		// The mesh is a square grid: keep the disc (the bank hides the rest anyway)
		if (r > 1.0 || vDepth < -0.05) discard;

		// Ripples: the slope of three waves crossing the lake
		vec2 g = vec2(0.8, 0.6) * cos(dot(vWorld.xz, vec2(0.8, 0.6)) * 1.3 + uTime * 1.1) * 0.5;
		g += vec2(-0.5, 0.9) * cos(dot(vWorld.xz, vec2(-0.5, 0.9)) * 2.1 + uTime * 1.7) * 0.3;
		g += vec2(0.2, -1.0) * cos(dot(vWorld.xz, vec2(0.2, -1.0)) * 3.7 + uTime * 2.3) * 0.15;
		// Rings spreading from the explorer when it's at the water's edge
		vec2 pr = vWorld.xz - uPlayer;
		float pd = length(pr);
		float wake = uNear * exp(-pd * 0.45);
		float wave = cos(pd * 3.0 - uTime * 5.0);
		g += (pr / max(pd, 0.001)) * wave * wake * 1.2;

		vec3 n = normalize(vec3(-g.x * 0.12, 1.0, -g.y * 0.12));
		vec3 view = normalize(cameraPosition - vWorld);
		float facing = 1.0 - max(dot(n, view), 0.0);
		float fres = 0.15 + 0.85 * facing * facing * facing;
		vec3 col = mix(mix(uDeepN, uDeepD, uDay), mix(uSkyN, uSkyD, uDay), fres);

		// Stars mirrored at night: sparse twinkling points that wobble with the ripples
		vec2 sp = vWorld.xz * 0.9 + n.xz * 1.5;
		vec2 cell = floor(sp);
		vec2 f = fract(sp) - 0.5 - (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.6;
		float h = hash(cell);
		float star = step(0.93, h) * (1.0 - smoothstep(0.02, 0.09, length(f)));
		star *= 0.5 + 0.5 * sin(uTime * 2.0 + h * 40.0);
		col += vec3(0.85, 0.9, 1.0) * star * (0.4 + fres) * 1.4 * (1.0 - uDay);

		// Moon / sun glint
		vec3 hv = normalize(uSunDir + view);
		float spec = pow(max(dot(n, hv), 0.0), 120.0);
		col += uSun * spec * (0.35 + 1.2 * uDay);

		// Data pulses rippling out from the centre, and a cyan glow along the shore
		float pulse = 1.0 - smoothstep(0.0, 0.04, abs(fract(r * 3.0 - uTime * 0.12) - 0.5));
		float night = 1.0 - 0.7 * uDay;
		col += uAccent * pulse * 0.14 * (1.0 - r) * night;
		// A glowing line exactly where the water meets the bank
		float shore = 1.0 - smoothstep(0.0, 0.12, vDepth);
		col += uAccent * shore * 0.4 * night + vec3(1.0) * shore * 0.2 * uDay;
		// Thin bright crests only, not a wash of colour
		float crest = 0.5 + 0.5 * wave;
		crest *= crest;
		crest *= crest;
		col += uAccent * wake * crest * 0.3 * night;

		// Clearer in the shallows, so the bank shows through at the edge
		float alpha = mix(0.86, 0.78, uDay) * mix(0.6, 1.0, smoothstep(0.0, 0.8, vDepth));
		gl_FragColor = vec4(col, alpha);
		#include <colorspace_fragment>
		#include <fog_fragment>
	}
`;

/* ---------- Water ---------- */

const Water: React.FC<{ follow: React.RefObject<Followable | null>; surface: (x: number, z: number) => number }> = ({ follow, surface }) => {
	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader: waterVertex,
				fragmentShader: waterFragment,
				transparent: true,
				fog: true,
				uniforms: {
					...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
					uTime: { value: 0 },
					uDay: { value: 0 },
					uRadius: { value: LAKE.waterR + 0.5 },
					uNear: { value: 0 },
					uCenter: { value: new THREE.Vector2(LAKE.x, LAKE.z) },
					uPlayer: { value: new THREE.Vector2(0, -999) },
					uDeepN: { value: new THREE.Color("#02040c") },
					uDeepD: { value: new THREE.Color("#2a6fae") },
					uSkyN: { value: new THREE.Color("#161c3a") },
					uSkyD: { value: new THREE.Color("#bfe0f7") },
					uAccent: { value: new THREE.Color(PALETTE.accent) },
					uSun: { value: new THREE.Color("#fff1d6") },
					uSunDir: { value: MOON_DIR.clone() },
				},
			}),
		[],
	);
	// A fine grid (0.5 m) carrying the water depth at each vertex, for the shoreline glow
	const geometry = useMemo(() => {
		const size = (LAKE.waterR + 0.5) * 2;
		const geo = new THREE.PlaneGeometry(size, size, 68, 68).rotateX(-Math.PI / 2);
		const pos = geo.attributes.position;
		const depth = new Float32Array(pos.count);
		for (let i = 0; i < pos.count; i++) depth[i] = LAKE.waterY - surface(LAKE.x + pos.getX(i), LAKE.z + pos.getZ(i));
		geo.setAttribute("aDepth", new THREE.BufferAttribute(depth, 1));
		return geo;
	}, [surface]);

	useFrame(({ clock }, delta) => {
		const u = material.uniforms;
		u.uTime.value = clock.elapsedTime;
		u.uDay.value = dayBlend.value;
		const p = follow.current?.currPos;
		if (!p) return;
		u.uPlayer.value.set(p.x, p.z);
		// Ripples only while the explorer is at the water's edge (or on the pier)
		const near = inLake(p.x, p.z, 2) ? 1 : 0;
		u.uNear.value += (near - u.uNear.value) * (1 - Math.exp(-delta * 3));
	});

	useEffect(
		() => () => {
			material.dispose();
			geometry.dispose();
		},
		[material, geometry],
	);

	return <mesh geometry={geometry} material={material} position={[LAKE.x, LAKE.waterY, LAKE.z]} renderOrder={2} />;
};

/* ---------- Data fish ---------- */

const SCARE_RADIUS = 5.5;
const SWIM_LIMIT = 11.5; // metres from the centre

interface School {
	r: number;
	speed: number;
	phase: number;
}

const DataFish: React.FC<{ count: number; follow: React.RefObject<Followable | null> }> = ({ count, follow }) => {
	const mesh = useRef<THREE.InstancedMesh>(null);

	const { schools, fish } = useMemo(() => {
		let seed = 99;
		const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
		const schools: School[] = [
			{ r: 4.5, speed: 0.22, phase: 0 },
			{ r: 8.5, speed: -0.16, phase: 2.1 },
			{ r: 6.5, speed: 0.19, phase: 4.2 },
			{ r: 10, speed: -0.12, phase: 1.1 },
		];
		const fish = Array.from({ length: count }, (_, i) => ({
			school: i % schools.length,
			ox: (rnd() - 0.5) * 3.2,
			oz: (rnd() - 0.5) * 3.2,
			phase: rnd() * Math.PI * 2,
			x: LAKE.x,
			z: LAKE.z,
			sx: 0,
			sz: 0,
			yaw: 0,
		}));
		return { schools, fish };
	}, [count]);

	const [geometry, material] = useMemo(() => {
		const geo = new THREE.OctahedronGeometry(1, 0);
		geo.scale(0.07, 0.04, 0.2);
		return [geo, new THREE.MeshBasicMaterial({ toneMapped: false })];
	}, []);

	const setup = (m: THREE.InstancedMesh | null) => {
		mesh.current = m;
		if (!m) return;
		const c = new THREE.Color();
		const a = new THREE.Color(PALETTE.accent);
		const b = new THREE.Color("#c4f5ff");
		fish.forEach((_, i) => m.setColorAt(i, c.copy(a).lerp(b, (i * 0.37) % 1)));
		if (m.instanceColor) m.instanceColor.needsUpdate = true;
	};

	const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), up: new THREE.Vector3(0, 1, 0) }), []);

	useFrame(({ clock }, delta) => {
		const m = mesh.current;
		if (!m) return;
		const t = clock.elapsedTime;
		const dt = Math.min(delta, 0.05);
		const player = follow.current?.currPos;
		fish.forEach((f, i) => {
			const sc = schools[f.school];
			const a = sc.phase + t * sc.speed;
			// Each fish keeps its place in the school, swaying a little
			const sway = t * 0.6 + f.phase;
			let tx = LAKE.x + Math.cos(a) * sc.r + f.ox * Math.cos(sway * 0.5) - f.oz * Math.sin(sway * 0.5);
			let tz = LAKE.z + Math.sin(a) * sc.r + f.ox * Math.sin(sway * 0.5) + f.oz * Math.cos(sway * 0.5);

			// Dart away from the explorer, then drift back
			if (player) {
				const dx = f.x - player.x;
				const dz = f.z - player.z;
				const d = Math.hypot(dx, dz);
				if (d < SCARE_RADIUS && d > 0.01) {
					const push = (SCARE_RADIUS - d) * 2.2 * dt;
					f.sx += (dx / d) * push;
					f.sz += (dz / d) * push;
				}
			}
			const decay = Math.exp(-dt * 0.8);
			f.sx *= decay;
			f.sz *= decay;
			tx += f.sx;
			tz += f.sz;

			// Stay in the deep part
			const rx = tx - LAKE.x;
			const rz = tz - LAKE.z;
			const rr = Math.hypot(rx, rz);
			if (rr > SWIM_LIMIT) {
				tx = LAKE.x + (rx / rr) * SWIM_LIMIT;
				tz = LAKE.z + (rz / rr) * SWIM_LIMIT;
			}

			const vx = tx - f.x;
			const vz = tz - f.z;
			if (vx * vx + vz * vz > 1e-6) {
				const want = Math.atan2(vx, vz);
				let diff = want - f.yaw;
				diff = Math.atan2(Math.sin(diff), Math.cos(diff));
				f.yaw += diff * Math.min(1, dt * 8);
			}
			f.x = tx;
			f.z = tz;

			tmp.p.set(f.x, LAKE.waterY - 0.22 + Math.sin(t * 2 + f.phase) * 0.04, f.z);
			tmp.q.setFromAxisAngle(tmp.up, f.yaw);
			m.setMatrixAt(i, tmp.m.compose(tmp.p, tmp.q, tmp.s));
		});
		m.instanceMatrix.needsUpdate = true;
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

/* ---------- Pier, shore wall, lamps and benches ---------- */

const deckMat = new THREE.MeshStandardMaterial({ color: "#2b3247", flatShading: true, roughness: 0.8, metalness: 0.2 });
const postMat = new THREE.MeshStandardMaterial({ color: "#161b29", flatShading: true, roughness: 0.7, metalness: 0.3 });
const accentMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });
const lampMat = new THREE.MeshBasicMaterial({ color: "#ffd9a0", toneMapped: false });

const PIER_LEN = PIER.toX - PIER.fromX;
const PIER_MID = (PIER.fromX + PIER.toX) / 2;
const PLANK = 0.42;
const RAIL_H = 0.85;

const Pier: React.FC = () => {
	const planks = Math.floor(PIER_LEN / PLANK);
	const posts = Math.floor(PIER_LEN / 2.8) + 1;

	const setPlanks = (m: THREE.InstancedMesh | null) => {
		if (!m) return;
		const mat = new THREE.Matrix4();
		for (let i = 0; i < planks; i++) {
			// A few planks sit a hair lower: hand-built look
			const dip = (i * 7) % 5 === 0 ? -0.012 : 0;
			m.setMatrixAt(i, mat.makeTranslation(PIER.fromX + PLANK * (i + 0.5), PIER.deckY - 0.04 + dip, PIER.z));
		}
		m.instanceMatrix.needsUpdate = true;
		m.computeBoundingSphere();
	};

	return (
		<group>
			<instancedMesh ref={setPlanks} args={[undefined, deckMat, planks]}>
				<boxGeometry args={[PLANK - 0.05, 0.08, PIER.halfWidth * 2]} />
			</instancedMesh>
			{/* Beams under the planks, and pairs of posts down to the lake bed */}
			{[-1, 1].map((s) => (
				<mesh key={`b${s}`} position={[PIER_MID, PIER.deckY - 0.14, PIER.z + s * (PIER.halfWidth - 0.15)]} material={postMat}>
					<boxGeometry args={[PIER_LEN, 0.14, 0.14]} />
				</mesh>
			))}
			{Array.from({ length: posts }, (_, i) => PIER.fromX + 0.3 + i * 2.8).flatMap((x) =>
				[-1, 1].map((s) => (
					<mesh key={`p${x}${s}`} position={[x, (PIER.deckY + LAKE.bedY) / 2, PIER.z + s * PIER.halfWidth]} material={postMat}>
						<cylinderGeometry args={[0.09, 0.11, PIER.deckY - LAKE.bedY, 6]} />
					</mesh>
				)),
			)}
			{/* Rails with a cyan strip, and one across the end */}
			{[-1, 1].map((s) => (
				<group key={`r${s}`}>
					{Array.from({ length: posts }, (_, i) => PIER.fromX + 0.3 + i * 2.8).map((x) => (
						<mesh key={x} position={[x, PIER.deckY + RAIL_H / 2, PIER.z + s * PIER.halfWidth]} material={postMat}>
							<boxGeometry args={[0.07, RAIL_H, 0.07]} />
						</mesh>
					))}
					<mesh position={[PIER_MID, PIER.deckY + RAIL_H, PIER.z + s * PIER.halfWidth]} material={postMat}>
						<boxGeometry args={[PIER_LEN, 0.06, 0.08]} />
					</mesh>
					<mesh position={[PIER_MID, PIER.deckY + RAIL_H + 0.035, PIER.z + s * PIER.halfWidth]} material={accentMat}>
						<boxGeometry args={[PIER_LEN, 0.015, 0.03]} />
					</mesh>
				</group>
			))}
			<mesh position={[PIER.toX - 0.05, PIER.deckY + RAIL_H, PIER.z]} material={postMat}>
				<boxGeometry args={[0.08, 0.06, PIER.halfWidth * 2]} />
			</mesh>

			{/* Colliders: the deck, a little ramp up from the shore, the rails */}
			<RigidBody type="fixed" colliders={false}>
				<CuboidCollider args={[PIER_LEN / 2, 0.1, PIER.halfWidth]} position={[PIER_MID, PIER.deckY - 0.1, PIER.z]} />
				<CuboidCollider
					args={[0.8, 0.05, PIER.halfWidth]}
					position={[PIER.fromX - 0.75, PIER.deckY - 0.17, PIER.z]}
					rotation={[0, 0, Math.atan2(0.25, 1.6)]}
				/>
				{[-1, 1].map((s) => (
					<CuboidCollider key={s} args={[PIER_LEN / 2, 0.6, 0.06]} position={[PIER_MID, PIER.deckY + 0.6, PIER.z + s * PIER.halfWidth]} />
				))}
				<CuboidCollider args={[0.06, 0.6, PIER.halfWidth]} position={[PIER.toX, PIER.deckY + 0.6, PIER.z]} />
			</RigidBody>
		</group>
	);
};

/** Invisible wall just inside the shoreline, open where the pier crosses it */
const ShoreWall: React.FC = () => {
	const segments = useMemo(() => {
		const n = 40;
		const half = (Math.PI * LAKE.wallR) / n + 0.05;
		const gap = Math.asin((PIER.halfWidth + 0.1) / LAKE.wallR) + Math.PI / n;
		const out: { x: number; z: number; rot: number }[] = [];
		for (let i = 0; i < n; i++) {
			const a = (i / n) * Math.PI * 2;
			// The pier points west (angle π)
			if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < gap) continue;
			out.push({ x: LAKE.x + Math.cos(a) * LAKE.wallR, z: LAKE.z + Math.sin(a) * LAKE.wallR, rot: -a });
		}
		return { out, half };
	}, []);

	return (
		<RigidBody type="fixed" colliders={false}>
			{segments.out.map((s, i) => (
				<CuboidCollider key={i} args={[0.15, 1, segments.half]} position={[s.x, LAKE.shoreY + 0.4, s.z]} rotation={[0, s.rot, 0]} />
			))}
		</RigidBody>
	);
};

const RING_R = (TRAILS.find((t) => t.id === "lakeRing")?.points[0].x ?? LAKE.x + 21) - LAKE.x;
const OUTSIDE = RING_R + TRAIL_HALF_WIDTH + 1;

/** Lamps round the circuit and benches facing the water */
const Furniture: React.FC<{ surface: (x: number, z: number) => number }> = ({ surface }) => {
	const lamps = useMemo(
		() =>
			Array.from({ length: 8 }, (_, k) => {
				const a = ((k + 0.5) * Math.PI) / 4;
				const x = LAKE.x + Math.cos(a) * OUTSIDE;
				const z = LAKE.z + Math.sin(a) * OUTSIDE;
				return { x, z, y: surface(x, z) };
			}),
		[surface],
	);
	// East, north and south; the west is where the trail and the pier arrive
	const benches = useMemo(
		() =>
			[0, Math.PI / 2, -Math.PI / 2].map((a) => {
				const x = LAKE.x + Math.cos(a) * (OUTSIDE + 0.6);
				const z = LAKE.z + Math.sin(a) * (OUTSIDE + 0.6);
				// Local +z faces the lake
				return { x, z, y: surface(x, z), rot: Math.atan2(LAKE.x - x, LAKE.z - z) };
			}),
		[surface],
	);

	return (
		<RigidBody type="fixed" colliders={false}>
			{lamps.map((l, i) => (
				<group key={`l${i}`} position={[l.x, l.y, l.z]}>
					<mesh position={[0, 1.15, 0]} material={postMat}>
						<cylinderGeometry args={[0.05, 0.08, 2.3, 6]} />
					</mesh>
					<mesh position={[0, 2.38, 0]} material={postMat}>
						<cylinderGeometry args={[0.2, 0.12, 0.1, 6]} />
					</mesh>
					<mesh position={[0, 2.25, 0]} material={lampMat}>
						<octahedronGeometry args={[0.13, 0]} />
					</mesh>
					<CuboidCollider args={[0.1, 1.15, 0.1]} position={[0, 1.15, 0]} />
				</group>
			))}
			{benches.map((b, i) => (
				<group key={`b${i}`} position={[b.x, b.y, b.z]} rotation={[0, b.rot, 0]}>
					<mesh position={[0, 0.45, 0]} material={deckMat}>
						<boxGeometry args={[1.6, 0.07, 0.45]} />
					</mesh>
					<mesh position={[0, 0.75, -0.2]} rotation={[-0.15, 0, 0]} material={deckMat}>
						<boxGeometry args={[1.6, 0.35, 0.05]} />
					</mesh>
					{[-0.65, 0.65].map((x) => (
						<mesh key={x} position={[x, 0.22, 0]} material={postMat}>
							<boxGeometry args={[0.07, 0.45, 0.4]} />
						</mesh>
					))}
					<mesh position={[0, 0.49, 0.2]} material={accentMat}>
						<boxGeometry args={[1.5, 0.01, 0.02]} />
					</mesh>
					<CuboidCollider args={[0.8, 0.4, 0.25]} position={[0, 0.4, 0]} />
				</group>
			))}
		</RigidBody>
	);
};

/* ---------- The data river that runs down the trail into the lake ---------- */

const LakeStream: React.FC<{ surface: (x: number, z: number) => number }> = ({ surface }) => {
	const stream = useMemo(() => {
		const trail = TRAILS.find((t) => t.id === "lake")!;
		const pts = trail.points;
		const points: { x: number; z: number }[] = [];
		// Along the trail's left edge (north side), from just past the junction
		for (let i = 4; i < pts.length; i++) {
			const a = pts[Math.max(0, i - 1)];
			const b = pts[Math.min(pts.length - 1, i + 1)];
			const tx = b.x - a.x;
			const tz = b.z - a.z;
			const len = Math.hypot(tx, tz) || 1;
			const off = -(TRAIL_HALF_WIDTH + 0.3);
			points.push({ x: pts[i].x + (-tz / len) * off, z: pts[i].z + (tx / len) * off });
		}
		// …then across the shore and into the water, beside the pier
		const last = points[points.length - 1];
		for (let x = last.x + 1; x < LAKE.x - LAKE.waterR + 3; x += 1) points.push({ x, z: PIER.z - PIER.halfWidth - 0.9 });
		const { geo, length } = ribbon(points, 0.4, 0.14, (x, z) => Math.max(surface(x, z), LAKE.waterY + 0.02));
		return { geo, mat: makeMaterial(length, 0.28) };
	}, [surface]);

	useFrame(({ clock }) => {
		const u = stream.mat.uniforms;
		u.uTime.value = clock.elapsedTime;
		u.uDay.value = dayBlend.value;
		u.uFar.value = NEAR_FADE + (MAP_FADE - NEAR_FADE) * viewBlend.value;
		u.uWiden.value = viewBlend.value * 1.2;
	});

	useEffect(
		() => () => {
			stream.geo.dispose();
			stream.mat.dispose();
		},
		[stream],
	);

	return <mesh geometry={stream.geo} material={stream.mat} renderOrder={3} />;
};

/* ---------- Fell in? Back to the shore ---------- */

interface Body {
	setTranslation: (v: { x: number; y: number; z: number }, wake: boolean) => void;
	setLinvel: (v: { x: number; y: number; z: number }, wake: boolean) => void;
}

const Rescue: React.FC<{ follow: React.RefObject<Followable | null>; surface: (x: number, z: number) => number }> = ({ follow, surface }) => {
	useFrame(() => {
		const f = follow.current as (Followable & { body?: Body }) | null;
		const p = f?.currPos;
		if (!p || !f.body) return;
		// Inside the shore wall and not up on the deck: in the water (or wading in the
		// shallows, where the wall would keep it from walking out). Under the pier counts.
		const onDeck = onPier(p.x, p.z, 0.2) && p.y > PIER.deckY;
		if (inLake(p.x, p.z, -0.4) && !onDeck && p.y < PIER.deckY + 0.6) {
			const x = PIER.fromX - 2;
			f.body.setTranslation({ x, y: surface(x, PIER.z) + 1, z: PIER.z }, true);
			f.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
		}
	});
	return null;
};

interface LakeProps {
	follow: React.RefObject<Followable | null>;
	surface: (x: number, z: number) => number;
	fish: number;
}

/** Physics parts (pier, wall, furniture) must sit inside <Physics> */
export const LakeSolids: React.FC<{ surface: (x: number, z: number) => number }> = ({ surface }) => (
	<>
		<Pier />
		<ShoreWall />
		<Furniture surface={surface} />
	</>
);

const Lake: React.FC<LakeProps> = ({ follow, surface, fish }) => (
	<>
		<Water follow={follow} surface={surface} />
		<DataFish count={fish} follow={follow} />
		<LakeStream surface={surface} />
		<Rescue follow={follow} surface={surface} />
	</>
);

export default Lake;
