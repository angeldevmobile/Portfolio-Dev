import React, { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PATH_START_Z } from "./zones";
import { pathX, zonePeaks } from "./lib/terrain";
import { PATH_HALF_WIDTH } from "./Path";
import type { Station } from "./layout";
import { PALETTE } from "./palette";
import { dayBlend, useWorld, viewBlend } from "./state";

/*
 * Data rivers: streams of light with packets flowing towards Orion.
 *  - Two run along the edges of the path. They glow up to the first barrier
 *    still standing and stay dim beyond it, so the lit stretch is your progress.
 *  - One per zone climbs from its terminal to its peak, drawn the first time
 *    you open that terminal (the same moment its constellation lights up).
 */

const EDGE_WIDTH = 0.22;
const EDGE_LIFT = 0.09;
const ZONE_WIDTH = 0.5;
const ZONE_LIFT = 0.22;
const REVEAL_SECONDS = 3.2;
export const NEAR_FADE = 190;
export const MAP_FADE = 1200;
/** No barrier ahead: every stretch is lit */
const ALL_LIT = -1e4;

const vertexShader = /* glsl */ `
	attribute vec2 aRib; // x: −1 … 1 across, y: metres along the stream
	attribute vec2 aOut; // horizontal unit vector away from the centre line
	uniform float uWiden; // extra half-width in metres (map view)
	varying vec2 vRib;
	varying float vZ;
	varying float vDepth;
	void main() {
		vRib = aRib;
		vec3 p = position + vec3(aOut.x, 0.0, aOut.y) * uWiden;
		vZ = p.z;
		vec4 mv = modelViewMatrix * vec4(p, 1.0);
		vDepth = -mv.z;
		gl_Position = projectionMatrix * mv;
	}
`;

const fragmentShader = /* glsl */ `
	uniform vec3 uColor;
	uniform float uTime;
	uniform float uSpeed;
	uniform float uLen;
	uniform float uReveal; // 0 … 1 of the length drawn so far
	uniform float uReach;  // world z of the first barrier still standing
	uniform float uDay;
	uniform float uFar; // fades out towards this distance (much further in map view)
	varying vec2 vRib;
	varying float vZ;
	varying float vDepth;

	void main() {
		float d = vRib.y;
		float head = uReveal * uLen;
		if (d > head + 0.5) discard;

		float core = 1.0 - smoothstep(0.15, 1.0, abs(vRib.x));
		float p = fract(d * 0.07 - uTime * uSpeed);
		float packet = smoothstep(0.0, 0.03, p) * (1.0 - smoothstep(0.03, 0.22, p));
		float flicker = 0.85 + 0.15 * sin(d * 1.7 + uTime * 4.0);
		// The walk goes towards −z: everything behind the first standing barrier is lit
		float lit = mix(0.18, 1.0, smoothstep(uReach - 3.0, uReach + 3.0, vZ));
		// x * x, not pow(x, 2.0): pow of a negative base is NaN in GLSL, and bloom
		// would smear a single NaN pixel across the whole screen
		float ds = (d - head) / 1.4;
		float spark = uReveal < 0.999 ? exp(-ds * ds) * 2.5 : 0.0;

		float a = core * ((0.35 * flicker + packet * 1.6) * lit + spark);
		a *= 1.0 - smoothstep(uFar * 0.37, uFar, vDepth);
		a *= 1.0 - 0.55 * uDay;
		gl_FragColor = vec4(uColor * a, 1.0);
		#include <colorspace_fragment>
	}
`;

/** Flat ribbon that follows the ground through a list of points */
export const ribbon = (points: { x: number; z: number }[], width: number, lift: number, surface: (x: number, z: number) => number) => {
	const pos: number[] = [];
	const rib: number[] = [];
	const out: number[] = [];
	const index: number[] = [];
	let dist = 0;
	for (let i = 0; i < points.length; i++) {
		const a = points[Math.max(0, i - 1)];
		const b = points[Math.min(points.length - 1, i + 1)];
		const tx = b.x - a.x;
		const tz = b.z - a.z;
		const len = Math.hypot(tx, tz) || 1;
		// Horizontal normal to the direction of flow
		const nx = -tz / len;
		const nz = tx / len;
		if (i > 0) dist += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
		for (const side of [-1, 1]) {
			const x = points[i].x + nx * side * width * 0.5;
			const z = points[i].z + nz * side * width * 0.5;
			pos.push(x, surface(x, z) + lift, z);
			rib.push(side, dist);
			out.push(nx * side, nz * side);
		}
	}
	for (let i = 0; i < points.length - 1; i++) {
		const a = i * 2;
		index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
	}
	const geo = new THREE.BufferGeometry();
	geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	geo.setAttribute("aRib", new THREE.Float32BufferAttribute(rib, 2));
	geo.setAttribute("aOut", new THREE.Float32BufferAttribute(out, 2));
	geo.setIndex(index);
	geo.computeBoundingSphere();
	return { geo, length: dist };
};

export const makeMaterial = (length: number, speed: number) =>
	new THREE.ShaderMaterial({
		vertexShader,
		fragmentShader,
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide,
		blending: THREE.AdditiveBlending,
		uniforms: {
			uColor: { value: new THREE.Color(PALETTE.accent) },
			uTime: { value: 0 },
			uSpeed: { value: speed },
			uLen: { value: length },
			uReveal: { value: 1 },
			uReach: { value: ALL_LIT },
			uDay: { value: 0 },
			uFar: { value: NEAR_FADE },
			uWiden: { value: 0 },
		},
	});

interface DataRiversProps {
	stations: Station[];
	surface: (x: number, z: number) => number;
	/** Where the path streams end: Orion's terminal */
	endZ: number;
}

const DataRivers: React.FC<DataRiversProps> = ({ stations, surface, endZ }) => {
	/* Path edges */
	const edges = useMemo(
		() =>
			[-1, 1].map((side) => {
				const points: { x: number; z: number }[] = [];
				for (let z = PATH_START_Z - 2; z >= endZ + 2; z -= 1) {
					const dx = pathX(z - 0.5) - pathX(z + 0.5);
					const len = Math.hypot(dx, 1);
					// Right of the walking direction is (1, dx) / len
					const off = (PATH_HALF_WIDTH + 0.18) * side;
					points.push({ x: pathX(z) + (off * 1) / len, z: z + (off * dx) / len });
				}
				const { geo, length } = ribbon(points, EDGE_WIDTH, EDGE_LIFT, surface);
				return { geo, mat: makeMaterial(length, 0.35) };
			}),
		[surface, endZ],
	);

	/* Barrier positions in walking order, to find the first one still standing */
	const gates = useMemo(
		() =>
			stations
				.filter((s) => s.barrier)
				.map((s) => ({ zoneId: s.zoneId, z: s.barrier!.z }))
				.sort((a, b) => b.z - a.z),
		[stations],
	);
	const reach = useMemo(() => ({ value: gates[0]?.z ?? endZ - 40 }), [gates, endZ]);

	/* One stream per zone, terminal → peak, meandering a little */
	const streams = useMemo(
		() =>
			stations.map((st, i) => {
				const peak = zonePeaks.find((p) => p.id === st.zoneId)!;
				const dx = peak.x - st.terminal.x;
				const dz = peak.z - st.terminal.z;
				const total = Math.hypot(dx, dz);
				const ux = dx / total;
				const uz = dz / total;
				const start = 1.8;
				const end = total - 3;
				const steps = Math.ceil((end - start) / 0.75);
				const points: { x: number; z: number }[] = [];
				for (let k = 0; k <= steps; k++) {
					const s = start + ((end - start) * k) / steps;
					const t = s / total;
					const wobble = Math.sin(t * Math.PI * 3 + i) * Math.sin(t * Math.PI) * 2.2;
					points.push({ x: st.terminal.x + ux * s - uz * wobble, z: st.terminal.z + uz * s + ux * wobble });
				}
				const { geo, length } = ribbon(points, ZONE_WIDTH, ZONE_LIFT, surface);
				const mat = makeMaterial(length, 0.22);
				mat.uniforms.uReveal.value = 0;
				return { zoneId: st.zoneId, geo, mat, startedAt: null as number | null };
			}),
		[stations, surface],
	);

	useFrame(({ clock }, delta) => {
		const t = clock.elapsedTime;
		const { unlocked, visited } = useWorld.getState();

		// Ease the lit stretch forward as barriers fall
		const ahead = gates.find((g) => !unlocked[g.zoneId]);
		// All down: aim past the end of the path so the whole route lights up
		const target = ahead ? ahead.z : endZ - 40;
		reach.value += (target - reach.value) * (1 - Math.exp(-delta * 0.8));

		const far = NEAR_FADE + (MAP_FADE - NEAR_FADE) * viewBlend.value;
		for (const e of edges) {
			e.mat.uniforms.uFar.value = far;
			e.mat.uniforms.uWiden.value = viewBlend.value * 0.9;
			e.mat.uniforms.uTime.value = t;
			e.mat.uniforms.uReach.value = reach.value;
			e.mat.uniforms.uDay.value = dayBlend.value;
		}
		for (const s of streams) {
			s.mat.uniforms.uFar.value = far;
			s.mat.uniforms.uWiden.value = viewBlend.value * 1.2;
			s.mat.uniforms.uTime.value = t;
			s.mat.uniforms.uDay.value = dayBlend.value;
			if (visited[s.zoneId] && s.startedAt === null) s.startedAt = t;
			if (s.startedAt !== null) s.mat.uniforms.uReveal.value = Math.min(1, (t - s.startedAt) / REVEAL_SECONDS);
		}
	});

	useEffect(
		() => () => {
			for (const e of [...edges, ...streams]) {
				e.geo.dispose();
				e.mat.dispose();
			}
		},
		[edges, streams],
	);

	return (
		<>
			{edges.map((e, i) => (
				<mesh key={i} geometry={e.geo} material={e.mat} renderOrder={1} frustumCulled={false} />
			))}
			{streams.map((s) => (
				<mesh key={s.zoneId} geometry={s.geo} material={s.mat} renderOrder={1} />
			))}
		</>
	);
};

export default DataRivers;
