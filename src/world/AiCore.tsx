import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useLang } from "../i18n/LanguageContext";
import type { Followable } from "./CameraRig";
import { CLEARINGS } from "./lib/trails";
import { BotBody, blink, useBotRefs, type BotRefs } from "./props/Npcs";
import { constellationCenter } from "./Constellations";
import { STATION_ZONES } from "./layout";
import { PALETTE } from "./palette";
import { dayBlend, useWorld } from "./state";

/*
 * The AI core: a giant neural network floating over a plaza, looked after by
 * a small team of robots. Pulses of light run through it from input (south)
 * to output (north); every lit constellation lights more of it, and with all
 * eleven it shines and sends a beam up to Orion's constellation.
 */

const C = CLEARINGS.core;
export const PLAZA_R = 14;

/* ---------- Network layout ---------- */

const LAYERS = [3, 5, 6, 6, 5, 3];
const L = LAYERS.length;
const LAYER_GAP = 2.8;
const NODE_GAP = 1.3;
const NET_Y = 4.8; // centre height above the plaza
const TOTAL = STATION_ZONES.length;

/** Input layer at the south end, output at the north (towards Orion) */
const zOf = (l: number) => C.z + ((L - 1) / 2 - l) * LAYER_GAP;

interface NetNode {
	layer: number;
	x: number;
	y: number;
	z: number;
}

const buildNodes = (ground: number): NetNode[] =>
	LAYERS.flatMap((n, l) =>
		Array.from({ length: n }, (_, i) => ({
			layer: l,
			x: C.x + Math.sin(i * 2.1 + l * 1.3) * 1.1,
			y: ground + NET_Y + (i - (n - 1) / 2) * NODE_GAP,
			z: zOf(l),
		})),
	);

/*
 * Pulses travelling through the network, in layers (0 = input … L−1 = output).
 * Robots fire them; the network advances them. Plain mutable state: read and
 * written every frame, never rendered by React.
 */
const MAX_PULSES = 4;
const net = {
	pulses: [] as number[],
	/** Clock time the last pulse reached the output */
	lastArrival: -99,
	fire(from = 0) {
		if (net.pulses.length < MAX_PULSES) net.pulses.push(from);
	},
};

/** Lit constellations → how much of the network glows (0 … L layers) */
const litLayers = (visited: Record<string, true>) => {
	const n = STATION_ZONES.filter((id) => visited[id]).length;
	return { n, layers: (n / TOTAL) * L };
};

/* ---------- Shaders ---------- */

const synapseVertex = /* glsl */ `
	attribute float aT; // position through the network, in layers
	varying float vT;
	void main() {
		vT = aT;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

const synapseFragment = /* glsl */ `
	uniform vec3 uColor;
	uniform vec4 uPulses;
	uniform float uLit;
	uniform float uTime;
	uniform float uDay;
	uniform float uComplete;
	varying float vT;
	void main() {
		// Lights up to uLit, a little at a time, like filling from the input side
		float lit = clamp(uLit - vT + 1.0, 0.0, 1.0);
		vec4 d = vec4(vT) - uPulses;
		vec4 g4 = exp(-d * d * 12.0);
		float g = g4.x + g4.y + g4.z + g4.w;
		float shimmer = uComplete * (0.6 + 0.4 * sin(uTime * 2.0 - vT * 1.5));
		float a = (0.1 + 0.5 * lit + 1.8 * g + 0.6 * shimmer) * (1.0 - 0.45 * uDay);
		gl_FragColor = vec4(uColor * a + vec3(g * 0.5), 1.0);
		#include <colorspace_fragment>
	}
`;

const nodeVertex = /* glsl */ `
	attribute float aLayer;
	varying float vLayer;
	varying float vRim;
	void main() {
		vLayer = aLayer;
		vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
		vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
		vRim = 1.0 - abs(dot(n, normalize(cameraPosition - world.xyz)));
		gl_Position = projectionMatrix * viewMatrix * world;
	}
`;

const nodeFragment = /* glsl */ `
	uniform vec3 uColor;
	uniform vec3 uDark;
	uniform vec4 uPulses;
	uniform float uLit;
	uniform float uTime;
	uniform float uComplete;
	varying float vLayer;
	varying float vRim;
	void main() {
		float lit = clamp(uLit - vLayer, 0.0, 1.0);
		vec4 d = vec4(vLayer) - uPulses;
		vec4 g4 = exp(-d * d * 10.0);
		float g = g4.x + g4.y + g4.z + g4.w;
		float breathe = 0.85 + 0.15 * sin(uTime * 1.7 + vLayer);
		vec3 col = mix(uDark, uColor, (0.15 + 0.75 * lit) * breathe) + uColor * vRim * (0.3 + lit * 0.6);
		col += vec3(1.0) * (g * 1.4 + uComplete * 0.25);
		gl_FragColor = vec4(col, 1.0);
		#include <colorspace_fragment>
	}
`;

const beamVertex = /* glsl */ `
	varying float vH;
	void main() {
		vH = uv.y;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

const beamFragment = /* glsl */ `
	uniform vec3 uColor;
	uniform float uOpacity;
	uniform float uTime;
	varying float vH;
	void main() {
		float flow = 0.7 + 0.3 * sin(vH * 60.0 - uTime * 6.0);
		float a = uOpacity * flow * (1.0 - smoothstep(0.75, 1.0, vH)) * smoothstep(0.0, 0.02, vH);
		gl_FragColor = vec4(uColor * a, 1.0);
	}
`;

/* ---------- Network ---------- */

const Network: React.FC<{ nodes: NetNode[] }> = ({ nodes }) => {
	const synapses = useMemo(() => {
		const parts: THREE.BufferGeometry[] = [];
		const up = new THREE.Vector3(0, 1, 0);
		for (let l = 0; l < L - 1; l++) {
			const from = nodes.filter((n) => n.layer === l);
			const to = nodes.filter((n) => n.layer === l + 1);
			for (const a of from) {
				for (const b of to) {
					const va = new THREE.Vector3(a.x, a.y, a.z);
					const vb = new THREE.Vector3(b.x, b.y, b.z);
					const dir = vb.clone().sub(va);
					const len = dir.length();
					const geo = new THREE.CylinderGeometry(0.028, 0.028, len, 5, 1, true);
					const pos = geo.attributes.position;
					const t = new Float32Array(pos.count);
					for (let i = 0; i < pos.count; i++) t[i] = pos.getY(i) < 0 ? l : l + 1;
					geo.setAttribute("aT", new THREE.BufferAttribute(t, 1));
					geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()));
					geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
					geo.deleteAttribute("uv");
					geo.deleteAttribute("normal");
					parts.push(geo);
				}
			}
		}
		const merged = mergeGeometries(parts);
		parts.forEach((g) => g.dispose());
		return merged;
	}, [nodes]);

	const pulses = useMemo(() => ({ value: new THREE.Vector4(-10, -10, -10, -10) }), []);
	const shared = useMemo(() => ({ lit: { value: 0 }, time: { value: 0 }, complete: { value: 0 } }), []);

	const synapseMat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader: synapseVertex,
				fragmentShader: synapseFragment,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				uniforms: {
					uColor: { value: new THREE.Color(PALETTE.accent) },
					uPulses: pulses,
					uLit: shared.lit,
					uTime: shared.time,
					uDay: { value: 0 },
					uComplete: shared.complete,
				},
			}),
		[pulses, shared],
	);

	const nodeMat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader: nodeVertex,
				fragmentShader: nodeFragment,
				uniforms: {
					uColor: { value: new THREE.Color(PALETTE.accent) },
					uDark: { value: new THREE.Color("#0b1a2a") },
					uPulses: pulses,
					uLit: shared.lit,
					uTime: shared.time,
					uComplete: shared.complete,
				},
			}),
		[pulses, shared],
	);
	const nodeGeo = useMemo(() => new THREE.IcosahedronGeometry(0.32, 1), []);

	const setNodes = (m: THREE.InstancedMesh | null) => {
		if (!m) return;
		const mat = new THREE.Matrix4();
		nodes.forEach((n, i) => m.setMatrixAt(i, mat.makeTranslation(n.x, n.y, n.z)));
		m.instanceMatrix.needsUpdate = true;
		m.geometry.setAttribute("aLayer", new THREE.InstancedBufferAttribute(new Float32Array(nodes.map((n) => n.layer)), 1));
		m.computeBoundingSphere();
	};

	/* The beam: from the output layer up to Orion's constellation */
	const beam = useMemo(() => {
		const out = nodes.filter((n) => n.layer === L - 1);
		const from = new THREE.Vector3(out[0].x, out.reduce((s, n) => s + n.y, 0) / out.length + 1.5, out[0].z);
		const to = constellationCenter("orion");
		const dir = to.clone().sub(from);
		const len = dir.length();
		const geo = new THREE.CylinderGeometry(1.6, 0.35, len, 16, 1, true);
		geo.translate(0, len / 2, 0);
		geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
		geo.translate(from.x, from.y, from.z);
		const mat = new THREE.ShaderMaterial({
			vertexShader: beamVertex,
			fragmentShader: beamFragment,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide,
			blending: THREE.AdditiveBlending,
			uniforms: { uColor: { value: new THREE.Color(PALETTE.accent) }, uOpacity: { value: 0 }, uTime: shared.time },
		});
		return { geo, mat };
	}, [nodes, shared]);

	useFrame(({ clock }, delta) => {
		const t = clock.elapsedTime;
		const { visited } = useWorld.getState();
		const { n, layers } = litLayers(visited);
		shared.time.value = t;
		shared.lit.value += (layers - shared.lit.value) * (1 - Math.exp(-delta * 1.2));
		const complete = n >= TOTAL ? 1 : 0;
		shared.complete.value += (complete - shared.complete.value) * (1 - Math.exp(-delta * 0.8));
		synapseMat.uniforms.uDay.value = dayBlend.value;
		beam.mat.uniforms.uOpacity.value = shared.complete.value * (0.55 - 0.3 * dayBlend.value);

		// Pulses run faster as more of the network lights up
		const speed = 1.4 + layers * 0.15;
		net.pulses = net.pulses.map((p) => p + delta * speed);
		if (net.pulses.some((p) => p > L - 0.5)) net.lastArrival = t;
		net.pulses = net.pulses.filter((p) => p <= L - 0.5);
		const p = net.pulses;
		pulses.value.set(p[0] ?? -10, p[1] ?? -10, p[2] ?? -10, p[3] ?? -10);
	});

	useEffect(
		() => () => {
			synapses.dispose();
			synapseMat.dispose();
			nodeMat.dispose();
			nodeGeo.dispose();
			beam.geo.dispose();
			beam.mat.dispose();
		},
		[synapses, synapseMat, nodeMat, nodeGeo, beam],
	);

	return (
		<group>
			<mesh geometry={synapses} material={synapseMat} renderOrder={1} frustumCulled={false} />
			<instancedMesh ref={setNodes} args={[nodeGeo, nodeMat, nodes.length]} />
			<mesh geometry={beam.geo} material={beam.mat} renderOrder={2} frustumCulled={false} />
		</group>
	);
};

/* ---------- Plaza ---------- */

const plazaVertex = /* glsl */ `
	#include <common>
	#include <fog_pars_vertex>
	attribute vec2 aPolar; // x: metres from the centre, y: angle
	varying vec2 vPolar;
	void main() {
		vPolar = aPolar;
		vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
		gl_Position = projectionMatrix * mvPosition;
		#include <fog_vertex>
	}
`;

const plazaFragment = /* glsl */ `
	#include <common>
	#include <fog_pars_fragment>
	uniform vec3 uStone;
	uniform vec3 uGap;
	uniform vec3 uAccent;
	uniform float uProgress;
	uniform float uTime;
	uniform float uDay;
	uniform float uRadius;
	varying vec2 vPolar;

	float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

	void main() {
		float r = vPolar.x;
		float a = vPolar.y;
		// Rings of tiles, more tiles per ring further out
		float ring = floor(r / 1.6);
		float per = max(6.0, floor(ring * 6.0));
		float seg = (a / 6.28318 + 0.5) * per + ring * 0.37;
		vec2 id = vec2(ring, floor(seg));
		float fr = fract(r / 1.6);
		float fs = fract(seg);
		float gap = 1.0 - smoothstep(0.02, 0.06, min(min(fr, 1.0 - fr), min(fs, 1.0 - fs) * max(1.0, ring)));
		vec3 col = mix(uStone * (0.8 + hash(id) * 0.3), uGap, gap);

		// Glowing rings: the dais under the network, and the plaza's edge
		float night = 1.0 - 0.6 * uDay;
		float glow = (1.0 - smoothstep(0.0, 0.08, abs(r - 3.2))) + (1.0 - smoothstep(0.0, 0.1, abs(r - (uRadius - 0.4))));
		// Light spreading out from the centre as the network lights up
		float wave = (1.0 - smoothstep(0.0, 0.25, abs(fract(r * 0.12 - uTime * 0.08) - 0.5))) * uProgress;
		col += uAccent * (glow * (0.4 + 0.6 * uProgress) + gap * wave * 0.5) * night;
		// Fade the outer edge into the grass
		gl_FragColor = vec4(col, 1.0 - smoothstep(uRadius - 0.2, uRadius, r));
		#include <colorspace_fragment>
		#include <fog_fragment>
	}
`;

const Plaza: React.FC<{ surface: (x: number, z: number) => number }> = ({ surface }) => {
	const geometry = useMemo(() => {
		const rings = 28;
		const segs = 72;
		const pos: number[] = [];
		const polar: number[] = [];
		const index: number[] = [];
		for (let i = 0; i <= rings; i++) {
			const r = (i / rings) * PLAZA_R;
			for (let j = 0; j <= segs; j++) {
				const a = (j / segs) * Math.PI * 2 - Math.PI;
				const x = C.x + Math.cos(a) * r;
				const z = C.z + Math.sin(a) * r;
				pos.push(x, surface(x, z) + 0.05, z);
				polar.push(r, a);
			}
		}
		const row = segs + 1;
		for (let i = 0; i < rings; i++) {
			for (let j = 0; j < segs; j++) {
				const a = i * row + j;
				// Counter-clockwise seen from above (angle runs from +x towards +z)
				index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
			}
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
		geo.setAttribute("aPolar", new THREE.Float32BufferAttribute(polar, 2));
		geo.setIndex(index);
		geo.computeBoundingSphere();
		return geo;
	}, [surface]);

	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader: plazaVertex,
				fragmentShader: plazaFragment,
				fog: true,
				transparent: true,
				uniforms: {
					...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
					uStone: { value: new THREE.Color("#2a3350") },
					uGap: { value: new THREE.Color("#0d1222") },
					uAccent: { value: new THREE.Color(PALETTE.accent) },
					uProgress: { value: 0 },
					uTime: { value: 0 },
					uDay: { value: 0 },
					uRadius: { value: PLAZA_R },
				},
				polygonOffset: true,
				polygonOffsetFactor: -1,
				polygonOffsetUnits: -1,
			}),
		[],
	);

	const night = useMemo(() => [new THREE.Color("#2a3350"), new THREE.Color("#0d1222")], []);
	const day = useMemo(() => [new THREE.Color("#a7a294"), new THREE.Color("#5f5a4e")], []);

	useFrame(({ clock }, delta) => {
		const u = material.uniforms;
		const { visited } = useWorld.getState();
		const target = litLayers(visited).n / TOTAL;
		u.uProgress.value += (target - u.uProgress.value) * (1 - Math.exp(-delta));
		u.uTime.value = clock.elapsedTime;
		u.uDay.value = dayBlend.value;
		u.uStone.value.lerpColors(night[0], day[0], dayBlend.value);
		u.uGap.value.lerpColors(night[1], day[1], dayBlend.value);
	});

	useEffect(
		() => () => {
			geometry.dispose();
			material.dispose();
		},
		[geometry, material],
	);

	return <mesh geometry={geometry} material={material} renderOrder={1} />;
};

/* ---------- Props with colliders: pylons, the orb dispenser, the analyst's chart ---------- */

const darkMat = new THREE.MeshStandardMaterial({ color: "#151b2b", flatShading: true, roughness: 0.6, metalness: 0.4 });
const accentMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });

const DISPENSER = { x: C.x + 3.5, z: C.z + 11 };
const PANEL = { x: C.x - 7.2, z: C.z };
const PYLONS = [0.25, 0.75, 1.25, 1.75].map((k) => ({ x: C.x + Math.cos(k * Math.PI) * (PLAZA_R - 1.2), z: C.z + Math.sin(k * Math.PI) * (PLAZA_R - 1.2) }));

/** Loss going down as the model trains: noisy exponential decay, 0 … 1 */
const lossAt = (u: number) => 0.12 + 0.82 * Math.exp(-u * 3.4) + Math.sin(u * 47) * 0.018 + Math.sin(u * 13) * 0.025;

const CHART_W = 2.2;
const CHART_H = 1.3;

const useChartTexture = (title: string) =>
	useMemo(() => {
		const canvas = document.createElement("canvas");
		canvas.width = 512;
		canvas.height = 304;
		const ctx = canvas.getContext("2d")!;
		ctx.fillStyle = "rgba(6, 30, 44, 0.75)";
		ctx.fillRect(0, 0, 512, 304);
		ctx.strokeStyle = "rgba(34, 211, 238, 0.7)";
		ctx.lineWidth = 3;
		ctx.strokeRect(4, 4, 504, 296);
		ctx.fillStyle = "#a5f3fc";
		ctx.font = "600 24px Consolas, Menlo, monospace";
		ctx.fillText(title, 24, 42);
		// Axes and grid
		ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
		ctx.lineWidth = 1;
		for (let i = 0; i <= 4; i++) {
			const y = 70 + i * 50;
			ctx.beginPath();
			ctx.moveTo(40, y);
			ctx.lineTo(490, y);
			ctx.stroke();
		}
		ctx.strokeStyle = PALETTE.accent;
		ctx.lineWidth = 4;
		ctx.beginPath();
		for (let i = 0; i <= 200; i++) {
			const u = i / 200;
			const x = 40 + u * 450;
			const y = 270 - lossAt(u) * 200;
			if (i === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		ctx.stroke();
		const tex = new THREE.CanvasTexture(canvas);
		tex.colorSpace = THREE.SRGBColorSpace;
		return tex;
	}, [title]);

/** Where on the chart (local panel coords) the training cursor sits at u */
const chartPoint = (u: number) => ({ x: ((40 + u * 450) / 512 - 0.5) * CHART_W, y: (0.5 - (270 - lossAt(u) * 200) / 304) * CHART_H });

const ChartPanel: React.FC<{ ground: number }> = ({ ground }) => {
	const { lang } = useLang();
	const texture = useChartTexture(lang === "es" ? "pérdida · entrenamiento" : "training loss");
	const dot = useRef<THREE.Mesh>(null);
	useEffect(() => () => texture.dispose(), [texture]);
	useFrame(({ clock }) => {
		const u = (clock.elapsedTime / 12) % 1;
		const p = chartPoint(u);
		dot.current?.position.set(p.x, p.y, 0.02);
	});
	return (
		<group position={[PANEL.x, ground, PANEL.z]} rotation={[0, Math.PI / 2, 0]}>
			<mesh position={[0, 0.6, 0]} material={darkMat}>
				<boxGeometry args={[0.18, 1.2, 0.18]} />
			</mesh>
			<group position={[0, 1.9, 0]}>
				<mesh>
					<planeGeometry args={[CHART_W, CHART_H]} />
					<meshBasicMaterial map={texture} transparent toneMapped={false} side={THREE.DoubleSide} depthWrite={false} />
				</mesh>
				<mesh ref={dot} material={accentMat}>
					<circleGeometry args={[0.045, 12]} />
				</mesh>
			</group>
		</group>
	);
};

export const CoreSolids: React.FC<{ surface: (x: number, z: number) => number }> = ({ surface }) => {
	const ground = surface(C.x, C.z);
	return (
		<>
			<RigidBody type="fixed" colliders={false}>
				{PYLONS.map((p, i) => (
					<group key={i} position={[p.x, surface(p.x, p.z), p.z]}>
						<mesh position={[0, 2.4, 0]} material={darkMat}>
							<cylinderGeometry args={[0.18, 0.4, 4.8, 4]} />
						</mesh>
						{/* Three bands of light up the obelisk */}
						{[1.1, 2.4, 3.7].map((y) => (
							<mesh key={y} position={[0, y, 0]} material={accentMat}>
								<cylinderGeometry args={[0.4 - y * 0.046 + 0.02, 0.4 - y * 0.046 + 0.03, 0.12, 4, 1, true]} />
							</mesh>
						))}
						<CylinderCollider args={[2.4, 0.4]} position={[0, 2.4, 0]} />
					</group>
				))}
				<group position={[DISPENSER.x, surface(DISPENSER.x, DISPENSER.z), DISPENSER.z]}>
					<mesh position={[0, 0.45, 0]} material={darkMat}>
						<cylinderGeometry args={[0.45, 0.6, 0.9, 8]} />
					</mesh>
					{[0, 1, 2].map((i) => (
						<mesh key={i} position={[Math.cos(i * 2.1) * 0.22, 1.02, Math.sin(i * 2.1) * 0.22]} material={accentMat}>
							<sphereGeometry args={[0.11, 10, 8]} />
						</mesh>
					))}
					<CylinderCollider args={[0.45, 0.6]} position={[0, 0.45, 0]} />
				</group>
				<CuboidCollider args={[0.15, 0.6, 0.15]} position={[PANEL.x, ground + 0.6, PANEL.z]} />
			</RigidBody>
			<ChartPanel ground={ground} />
		</>
	);
};

/* ---------- The robots ---------- */

type Vec = { x: number; z: number };

const turn = (g: THREE.Group, yaw: number, k: number) => {
	const diff = Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y));
	g.rotation.y += diff * k;
};

const yawTo = (from: Vec, to: Vec) => Math.atan2(to.x - from.x, to.z - from.z);

/** Moves towards a point at a speed; returns true when there */
const walkTo = (pos: Vec, target: Vec, step: number) => {
	const dx = target.x - pos.x;
	const dz = target.z - pos.z;
	const d = Math.hypot(dx, dz);
	if (d <= step) {
		pos.x = target.x;
		pos.z = target.z;
		return true;
	}
	pos.x += (dx / d) * step;
	pos.z += (dz / d) * step;
	return false;
};

const NOTICE_RADIUS = 10;
const TALK_RADIUS = 9;

interface CoreBotsProps {
	nodes: NetNode[];
	follow: React.RefObject<Followable | null>;
	surface: (x: number, z: number) => number;
}

const CoreBots: React.FC<CoreBotsProps> = ({ nodes, follow, surface }) => {
	const { lang, ui } = useLang();
	const ground = surface(C.x, C.z);

	// Trainer, engineer, two helpers, analyst
	const trainer = useBotRefs();
	const engineer = useBotRefs();
	const helperA = useBotRefs();
	const helperB = useBotRefs();
	const analyst = useBotRefs();
	const groups = useRef<(THREE.Group | null)[]>([]);
	const trainerOrb = useRef<THREE.Mesh>(null);
	const ball = useRef<THREE.Mesh>(null);
	const sparks = useRef<THREE.Points>(null);
	const bubbleAnchor = useRef<THREE.Group>(null);

	const inputs = useMemo(() => nodes.filter((n) => n.layer === 0), [nodes]);
	const fixRoute = useMemo(() => {
		// The engineer mends a high synapse between the two middle layers
		const a = nodes.filter((n) => n.layer === 2).sort((p, q) => q.y - p.y)[0];
		const b = nodes.filter((n) => n.layer === 3).sort((p, q) => q.y - p.y)[1];
		return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
	}, [nodes]);

	const HOME = useMemo(
		() => ({
			engineer: { x: C.x + 2.3, z: fixRoute.z + 0.4 },
			helperA: { x: C.x + 7.5, z: C.z + 3 },
			helperB: { x: C.x + 7.5, z: C.z - 2.6 },
			analyst: { x: PANEL.x + 1.9, z: PANEL.z + 0.7 },
		}),
		[fixRoute],
	);

	/* Routine state, kept between frames */
	const s = useRef({
		clock: 0,
		trainer: { pos: { ...DISPENSER, z: DISPENSER.z - 1 }, phase: "toNode" as "toNode" | "launch" | "back" | "pick", timer: 0, target: 0, launchFrom: new THREE.Vector3() },
		toss: { holder: 0, phase: "hold" as "hold" | "fly" | "launch" | "wait", timer: 0, catches: 0, from: new THREE.Vector3(), to: new THREE.Vector3() },
		engineerTimer: 0,
		nearSince: null as number | null,
		greeted: false,
	});

	const sparkGeo = useMemo(() => {
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(14 * 3), 3));
		return g;
	}, []);
	const sparkMat = useMemo(
		() => new THREE.PointsMaterial({ color: "#fff1c2", size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
		[],
	);
	useEffect(
		() => () => {
			sparkGeo.dispose();
			sparkMat.dispose();
		},
		[sparkGeo, sparkMat],
	);

	/* Speech bubble: React state, but it changes only every few seconds */
	const [bubble, setBubble] = useState<{ show: boolean; line: number }>({ show: false, line: 0 });
	const bubbleRef = useRef(bubble);
	bubbleRef.current = bubble;

	useFrame(({ clock }, delta) => {
		const t = clock.elapsedTime;
		const st = s.current;
		const { visited } = useWorld.getState();
		const { n } = litLayers(visited);
		const complete = n >= TOTAL;
		// Busier with every lit constellation
		const speed = 1 + n * 0.06;
		const dt = Math.min(delta, 0.05) * speed;
		st.clock += dt;

		const player = follow.current?.currPos;
		const playerNear = !!player && Math.hypot(player.x - C.x, player.z - C.z) < PLAZA_R + 2;
		if (playerNear && st.nearSince === null) st.nearSince = t;
		if (!playerNear) {
			st.nearSince = null;
			st.greeted = false;
		}
		// The first few seconds you're here, everyone stops to look at you
		const noticing = st.nearSince !== null && t - st.nearSince < 3.2;
		const celebrate = complete || t - net.lastArrival < 1.4;
		const hop = (seed: number) => (celebrate ? Math.max(0, Math.sin(t * 7 + seed)) * 0.35 : 0);

		const place = (i: number, pos: Vec, y = 0) => {
			const g = groups.current[i];
			if (g) g.position.set(pos.x, surface(pos.x, pos.z) + y, pos.z);
			return g;
		};
		const facePlayerIfNoticing = (g: THREE.Group | null, pos: Vec, otherwise: number, k = 0.12) => {
			if (!g) return;
			const near = player && Math.hypot(player.x - pos.x, player.z - pos.z) < NOTICE_RADIUS;
			turn(g, noticing && near && player ? yawTo(pos, player) : otherwise, k);
		};
		const arms = (refs: BotRefs, left: number, right: number) => {
			if (refs.armL.current) refs.armL.current.rotation.z = left;
			if (refs.armR.current) refs.armR.current.rotation.z = right;
		};
		const resetSwing = (refs: BotRefs, swing = 0) => {
			if (refs.armL.current) refs.armL.current.rotation.x = swing * 0.6;
			if (refs.armR.current) refs.armR.current.rotation.x = -swing * 0.6;
		};

		/* Trainer: dispenser → under an input node → orb up into the node → back */
		{
			const tr = st.trainer;
			const node = inputs[tr.target % inputs.length];
			const spot = { x: node.x + 0.2, z: node.z + 1.1 };
			const step = dt * 1.3;
			let moving = false;
			let face = 0;
			if (noticing) {
				// Waits while being looked at
			} else if (tr.phase === "toNode") {
				moving = !walkTo(tr.pos, spot, step);
				face = yawTo(tr.pos, spot);
				if (!moving) [tr.phase, tr.timer] = ["launch", 0];
			} else if (tr.phase === "launch") {
				tr.timer += dt;
				face = yawTo(tr.pos, { x: node.x, z: node.z });
				if (tr.timer >= 1.2) {
					net.fire(0);
					[tr.phase, tr.timer] = ["back", 0];
				}
			} else if (tr.phase === "back") {
				const home = { x: DISPENSER.x - 0.9, z: DISPENSER.z - 0.6 };
				moving = !walkTo(tr.pos, home, step);
				face = yawTo(tr.pos, home);
				if (!moving) [tr.phase, tr.timer] = ["pick", 0];
			} else {
				tr.timer += dt;
				face = yawTo(tr.pos, DISPENSER);
				if (tr.timer >= 1) [tr.phase, tr.target] = ["toNode", tr.target + 1];
			}
			const g = place(0, tr.pos, hop(0));
			if (g) facePlayerIfNoticing(g, tr.pos, noticing ? g.rotation.y : face, moving ? 0.15 : 0.08);
			const swing = moving ? Math.sin(st.clock * 8) : 0;
			resetSwing(trainer, swing);
			if (trainer.root.current) trainer.root.current.position.y = moving ? Math.abs(swing) * 0.05 : 0;
			const lifting = tr.phase === "launch" && !noticing;
			arms(trainer, lifting || celebrate ? -2.6 : 0, lifting || celebrate ? 2.6 : 0);
			if (noticing && !st.greeted && trainer.armR.current) trainer.armR.current.rotation.z = 2.4 + Math.sin(t * 9) * 0.45;
			blink(trainer.eyes.current, t, 1);

			// The orb: in the hands, rising to the node while launching, hidden otherwise
			const orb = trainerOrb.current;
			if (orb && g) {
				const carrying = tr.phase === "toNode" || tr.phase === "pick";
				orb.visible = carrying || tr.phase === "launch";
				const hands = new THREE.Vector3(0, 0.95, 0.38).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position);
				if (tr.phase === "launch") {
					const k = Math.min(1, Math.max(0, (tr.timer - 0.3) / 0.9));
					orb.position.lerpVectors(hands, new THREE.Vector3(node.x, node.y, node.z), k * k);
				} else orb.position.copy(hands);
			}
		}

		/* Engineer: hovers by a high synapse, sparks while mending it, then a pulse runs from there */
		{
			st.engineerTimer += dt;
			const cycle = 8;
			const mending = st.engineerTimer % cycle < 5.5;
			if (st.engineerTimer > cycle) {
				st.engineerTimer -= cycle;
				net.fire(2.5);
			}
			const pos = HOME.engineer;
			const g = place(1, pos, 2.2 + Math.sin(t * 1.6) * 0.15 + hop(1));
			facePlayerIfNoticing(g, pos, yawTo(pos, fixRoute), 0.06);
			arms(engineer, celebrate ? -2.6 : -0.3, celebrate ? 2.6 : mending ? 2.2 + Math.sin(t * 14) * 0.08 : 0.4);
			resetSwing(engineer);
			blink(engineer.eyes.current, t, 2);
			const pts = sparks.current;
			if (pts) {
				pts.visible = mending && !celebrate;
				const arr = sparkGeo.attributes.position.array as Float32Array;
				for (let i = 0; i < 14; i++) {
					const k = (t * 3 + i * 0.37) % 1;
					const a = i * 2.4 + Math.floor(t * 3 + i * 0.37) * 1.7;
					arr[i * 3] = fixRoute.x + Math.cos(a) * k * 0.5;
					arr[i * 3 + 1] = fixRoute.y + k * 0.25 - k * k * 0.6;
					arr[i * 3 + 2] = fixRoute.z + Math.sin(a) * k * 0.5;
				}
				sparkGeo.attributes.position.needsUpdate = true;
			}
		}

		/* Helpers: toss an orb back and forth; every third catch it goes into the network */
		{
			const to = st.toss;
			const A = HOME.helperA;
			const B = HOME.helperB;
			const holderPos = to.holder === 0 ? A : B;
			const hand = (p: Vec, dir: number) => new THREE.Vector3(p.x, surface(p.x, p.z) + 0.95, p.z + dir * 0.35);
			const target = inputs[Math.floor(inputs.length / 2)];
			if (!noticing) to.timer += dt;
			if (to.phase === "hold" && to.timer > 0.7) {
				to.timer = 0;
				if (to.holder === 0 && to.catches >= 3) {
					to.phase = "launch";
					to.from.copy(hand(A, 1));
					to.to.set(target.x, target.y, target.z);
				} else {
					to.phase = "fly";
					to.from.copy(hand(holderPos, to.holder === 0 ? -1 : 1));
					to.to.copy(hand(to.holder === 0 ? B : A, to.holder === 0 ? 1 : -1));
				}
			} else if (to.phase === "fly" && to.timer > 1.1) {
				[to.phase, to.timer, to.holder, to.catches] = ["hold", 0, 1 - to.holder, to.catches + 1];
			} else if (to.phase === "launch" && to.timer > 1.4) {
				net.fire(0);
				[to.phase, to.timer, to.catches] = ["wait", 0, 0];
			} else if (to.phase === "wait" && to.timer > 2.2) {
				[to.phase, to.timer, to.holder] = ["hold", 0, 0];
			}

			const ga = place(2, A, hop(2));
			const gb = place(3, B, hop(3));
			const launching = to.phase === "launch" || to.phase === "wait";
			facePlayerIfNoticing(ga, A, launching ? yawTo(A, target) : yawTo(A, B));
			facePlayerIfNoticing(gb, B, launching ? yawTo(B, target) : yawTo(B, A));
			const reach = (holding: boolean) => (holding ? 1.3 : 0.15);
			arms(helperA, celebrate ? -2.6 : -reach(to.holder === 0 && to.phase === "hold"), celebrate ? 2.6 : reach(to.holder === 0 && to.phase === "hold"));
			arms(helperB, celebrate ? -2.6 : -reach(to.holder === 1 && to.phase === "hold"), celebrate ? 2.6 : reach(to.holder === 1 && to.phase === "hold"));
			// One of the helpers waves when you arrive
			if (noticing && helperB.armR.current) helperB.armR.current.rotation.z = 2.4 + Math.sin(t * 9) * 0.45;
			resetSwing(helperA);
			resetSwing(helperB);
			blink(helperA.eyes.current, t, 3);
			blink(helperB.eyes.current, t, 4);

			const b = ball.current;
			if (b) {
				b.visible = to.phase !== "wait";
				if (to.phase === "hold") b.position.copy(hand(holderPos, to.holder === 0 ? -1 : 1));
				else if (to.phase === "fly") {
					const k = to.timer / 1.1;
					b.position.lerpVectors(to.from, to.to, k);
					b.position.y += Math.sin(k * Math.PI) * 2.2;
				} else if (to.phase === "launch") {
					const k = Math.min(1, to.timer / 1.4);
					b.position.lerpVectors(to.from, to.to, k);
					b.position.y += Math.sin(k * Math.PI) * 1.5;
				}
			}
		}

		/* Analyst: watches the loss curve, nods now and then, scratches its antenna */
		{
			const pos = HOME.analyst;
			const g = place(4, pos, hop(4));
			facePlayerIfNoticing(g, pos, yawTo(pos, PANEL), 0.08);
			const c = st.clock % 11;
			const scratching = c > 8 && c < 10;
			const nod = c > 3 && c < 4 ? Math.sin((c - 3) * Math.PI * 2) * 0.12 : 0;
			if (analyst.root.current) analyst.root.current.rotation.x = nod;
			arms(analyst, celebrate ? -2.6 : -0.15, celebrate ? 2.6 : scratching ? 2.9 + Math.sin(t * 12) * 0.12 : 0.15);
			resetSwing(analyst);
			blink(analyst.eyes.current, t, 5);
		}

		if (noticing && t - (st.nearSince ?? t) > 3) st.greeted = true;

		/* Speech bubble over whichever robot is nearest the visitor */
		let show = false;
		if (player && st.nearSince !== null && t - st.nearSince > 1.5) {
			let best = Infinity;
			groups.current.forEach((g) => {
				if (!g) return;
				const d = Math.hypot(player.x - g.position.x, player.z - g.position.z);
				if (d < best) {
					best = d;
					bubbleAnchor.current?.position.set(g.position.x, g.position.y + 1.9, g.position.z);
				}
			});
			show = best < TALK_RADIUS;
		}
		const line = complete ? -1 : Math.floor(t / 5) % 4;
		if (show !== bubbleRef.current.show || line !== bubbleRef.current.line) setBubble({ show, line });
	});

	const c = ui.world.core;
	const n = useWorld((st) => STATION_ZONES.filter((id) => st.visited[id]).length);
	const lines = [c.training, c.progress(n, TOTAL), c.fromLake, c.terminals];
	const text = bubble.line < 0 ? c.complete : lines[bubble.line];

	const tints = ["#c0d0f0", "#9aa6c2", "#7fb3c8", "#7fb3c8", "#b9a7d8"];
	const refs = [trainer, engineer, helperA, helperB, analyst];

	return (
		<group>
			{refs.map((r, i) => (
				<group
					key={i}
					ref={(g) => {
						groups.current[i] = g;
					}}>
					<BotBody tint={tints[i]} refs={r} />
					{/* The engineer flies: a thruster glow instead of feet on the ground */}
					{i === 1 && (
						<mesh position={[0, -0.05, 0]} rotation={[Math.PI, 0, 0]}>
							<coneGeometry args={[0.16, 0.5, 8, 1, true]} />
							<meshBasicMaterial color={PALETTE.accent} transparent opacity={0.55} toneMapped={false} depthWrite={false} side={THREE.DoubleSide} />
						</mesh>
					)}
				</group>
			))}
			<mesh ref={trainerOrb} material={accentMat}>
				<sphereGeometry args={[0.13, 12, 10]} />
			</mesh>
			<mesh ref={ball} material={accentMat}>
				<sphereGeometry args={[0.13, 12, 10]} />
			</mesh>
			<points ref={sparks} geometry={sparkGeo} material={sparkMat} frustumCulled={false} />
			<group ref={bubbleAnchor} position={[C.x, ground + 3, C.z]}>
				{bubble.show && (
					<Html center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
						<div className="core-bubble" lang={lang} role="status">
							{text}
						</div>
					</Html>
				)}
			</group>
		</group>
	);
};

/* ---------- The whole core ---------- */

const AiCore: React.FC<{ follow: React.RefObject<Followable | null>; surface: (x: number, z: number) => number }> = ({ follow, surface }) => {
	const ground = surface(C.x, C.z);
	const nodes = useMemo(() => buildNodes(ground), [ground]);

	// A visitor walking in sets the network thinking: one pulse on arrival
	const wasNear = useRef(false);
	useFrame(() => {
		const p = follow.current?.currPos;
		const near = !!p && Math.hypot(p.x - C.x, p.z - C.z) < PLAZA_R + 6;
		if (near && !wasNear.current) net.fire(0);
		wasNear.current = near;
	});

	return (
		<>
			<Plaza surface={surface} />
			<Network nodes={nodes} />
			<CoreBots nodes={nodes} follow={follow} surface={surface} />
		</>
	);
};

export default AiCore;
