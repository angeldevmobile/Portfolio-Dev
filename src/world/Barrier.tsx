import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { Station } from "./layout";

type BarrierPlacement = NonNullable<Station["barrier"]>;
import { useWorld } from "./state";
import { PALETTE } from "./palette";

/*
 * Holographic energy barrier across the path. It blocks the way until the
 * explorer comes close, then dissolves (noise-driven burn with a bright edge)
 * and bursts into particles that drift up and fade.
 */
const HEIGHT = 4.6;
const COLUMNS = 40;
const DISSOLVE_SECONDS = 1.8;
const PARTICLES_SECONDS = 2.6;

const wallVertex = /* glsl */ `
	attribute vec2 aWall; // x: metres across, y: metres above the ground
	varying vec2 vWall;
	void main() {
		vWall = aWall;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

const wallFragment = /* glsl */ `
	uniform float uTime;
	uniform float uDissolve;
	uniform vec3 uColor;
	uniform float uHalfWidth;
	varying vec2 vWall;

	float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
	float noise(vec2 p) {
		vec2 i = floor(p), f = fract(p);
		vec2 u = f * f * (3.0 - 2.0 * f);
		return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
	}
	// Distance to the edge of the nearest hexagon cell
	float hexEdge(vec2 p) {
		const vec2 s = vec2(1.0, 1.7320508);
		vec4 h = vec4(p, p - vec2(0.5, 1.0)) / s.xyxy;
		vec4 c = floor(h) + 0.5;
		vec4 a = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
		vec2 g = dot(a.xy, a.xy) < dot(a.zw, a.zw) ? a.xy : a.zw;
		vec2 q = abs(g);
		return 0.5 - max(dot(q, s * 0.5), q.x);
	}

	void main() {
		vec2 p = vWall;
		float n = noise(p * 0.55) * 0.7 + noise(p * 2.1) * 0.3;
		if (n < uDissolve) discard;

		float edge = 1.0 - smoothstep(0.0, 0.05, hexEdge(p * 1.6));
		float scan = 0.5 + 0.5 * sin(p.y * 6.0 - uTime * 3.0);
		float pulse = 0.5 + 0.5 * sin(uTime * 1.7 + p.x * 0.4);
		float ground = 1.0 - smoothstep(0.0, 0.9, p.y);
		float top = smoothstep(${HEIGHT.toFixed(1)} - 1.2, ${HEIGHT.toFixed(1)}, p.y);
		float sides = smoothstep(uHalfWidth - 2.5, uHalfWidth, abs(p.x));

		float alpha = 0.08 + edge * (0.35 + 0.25 * pulse) + scan * 0.05 + ground * 0.4;
		alpha *= (1.0 - top) * (1.0 - sides * 0.6);
		// Burning edge while it dissolves
		float burn = uDissolve > 0.0 ? 1.0 - smoothstep(0.0, 0.07, n - uDissolve) : 0.0;
		vec3 col = uColor * (1.0 + edge * 0.6) + vec3(1.0) * burn * 1.5;
		alpha = max(alpha, burn);

		gl_FragColor = vec4(col, alpha);
		#include <colorspace_fragment>
	}
`;

const particleVertex = /* glsl */ `
	uniform float uT;
	uniform float uPixelRatio;
	attribute vec3 aVel;
	attribute float aSize;
	varying float vAlpha;
	void main() {
		float t = uT;
		vec3 p = position + aVel * t + vec3(0.0, 1.2 * t * t, 0.0);
		vec4 mv = modelViewMatrix * vec4(p, 1.0);
		gl_Position = projectionMatrix * mv;
		gl_PointSize = aSize * uPixelRatio * (1.0 - t * 0.5) / -mv.z;
		vAlpha = 1.0 - smoothstep(0.35, 1.0, t);
	}
`;

const particleFragment = /* glsl */ `
	uniform vec3 uColor;
	varying float vAlpha;
	void main() {
		float d = length(gl_PointCoord - 0.5);
		float glow = pow(1.0 - smoothstep(0.0, 0.5, d), 1.6);
		gl_FragColor = vec4(uColor * glow * vAlpha, 1.0);
		#include <colorspace_fragment>
	}
`;

interface BarrierProps {
	zoneId: string;
	barrier: BarrierPlacement;
	surface: (x: number, z: number) => number;
	particles: number;
}

const Barrier: React.FC<BarrierProps> = ({ zoneId, barrier, surface, particles }) => {
	const unlocked = useWorld((s) => !!s.unlocked[zoneId]);
	const startedAt = useRef<number | null>(null);
	const [phase, setPhase] = useState<"locked" | "dissolving" | "gone">(unlocked ? "gone" : "locked");

	// Wall mesh that hugs the ground across the valley floor
	const geometry = useMemo(() => {
		const c = Math.cos(barrier.rotY);
		const s = Math.sin(barrier.rotY);
		const pos: number[] = [];
		const wall: number[] = [];
		const index: number[] = [];
		for (let i = 0; i <= COLUMNS; i++) {
			const u = (i / COLUMNS) * 2 - 1;
			const lx = u * barrier.halfWidth;
			const ground = surface(barrier.x + lx * c, barrier.z - lx * s) - barrier.y;
			pos.push(lx, ground - 0.3, 0, lx, ground + HEIGHT, 0);
			wall.push(lx, -0.3, lx, HEIGHT);
		}
		for (let i = 0; i < COLUMNS; i++) {
			const a = i * 2;
			index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
		geo.setAttribute("aWall", new THREE.Float32BufferAttribute(wall, 2));
		geo.setIndex(index);
		geo.computeBoundingSphere();
		return geo;
	}, [barrier, surface]);

	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader: wallVertex,
				fragmentShader: wallFragment,
				transparent: true,
				depthWrite: false,
				side: THREE.DoubleSide,
				blending: THREE.AdditiveBlending,
				uniforms: {
					uTime: { value: 0 },
					uDissolve: { value: 0 },
					uColor: { value: new THREE.Color(PALETTE.accent) },
					uHalfWidth: { value: barrier.halfWidth },
				},
			}),
		[barrier.halfWidth],
	);

	// Burst: particles start on the wall surface and fly off both ways
	const burst = useMemo(() => {
		const pos = new Float32Array(particles * 3);
		const vel = new Float32Array(particles * 3);
		const size = new Float32Array(particles);
		for (let i = 0; i < particles; i++) {
			const lx = (Math.random() * 2 - 1) * barrier.halfWidth;
			pos.set([lx, Math.random() * HEIGHT, 0], i * 3);
			vel.set([(Math.random() - 0.5) * 3, Math.random() * 2.5 + 0.5, (Math.random() - 0.5) * 7], i * 3);
			size[i] = 40 + Math.random() * 90;
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
		geo.setAttribute("aVel", new THREE.BufferAttribute(vel, 3));
		geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
		const mat = new THREE.ShaderMaterial({
			vertexShader: particleVertex,
			fragmentShader: particleFragment,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			uniforms: { uT: { value: 0 }, uPixelRatio: { value: 1 }, uColor: { value: new THREE.Color(PALETTE.accent) } },
		});
		return { geo, mat };
	}, [particles, barrier.halfWidth]);

	useEffect(() => {
		if (unlocked && phase === "locked") setPhase("dissolving");
	}, [unlocked, phase]);

	useFrame(({ clock, viewport }) => {
		material.uniforms.uTime.value = clock.elapsedTime;
		if (phase !== "dissolving") return;
		if (startedAt.current === null) startedAt.current = clock.elapsedTime;
		const t = clock.elapsedTime - startedAt.current;
		material.uniforms.uDissolve.value = Math.min(1.05, t / DISSOLVE_SECONDS);
		burst.mat.uniforms.uT.value = Math.min(1, t / PARTICLES_SECONDS);
		burst.mat.uniforms.uPixelRatio.value = viewport.dpr;
		if (t > PARTICLES_SECONDS) setPhase("gone");
	});

	useEffect(
		() => () => {
			geometry.dispose();
			material.dispose();
			burst.geo.dispose();
			burst.mat.dispose();
		},
		[geometry, material, burst],
	);

	return (
		<group position={[barrier.x, barrier.y, barrier.z]} rotation={[0, barrier.rotY, 0]}>
			{phase === "locked" && (
				<RigidBody type="fixed" colliders={false}>
					<CuboidCollider args={[barrier.halfWidth, 3, 0.3]} position={[0, 2.4, 0]} />
				</RigidBody>
			)}
			{phase !== "gone" && <mesh geometry={geometry} material={material} renderOrder={2} />}
			{phase === "dissolving" && <points geometry={burst.geo} material={burst.mat} frustumCulled={false} />}

			{/* Emitter pylons at both ends; they stay once the gate is open */}
			{[-1, 1].map((side) => {
				const lx = side * (barrier.halfWidth + 0.3);
				const c = Math.cos(barrier.rotY);
				const s = Math.sin(barrier.rotY);
				const ground = surface(barrier.x + lx * c, barrier.z - lx * s) - barrier.y;
				return (
					<group key={side} position={[lx, ground, 0]}>
						<mesh position={[0, 2.6, 0]}>
							<boxGeometry args={[0.45, 5.2, 0.45]} />
							<meshStandardMaterial color="#1a2134" flatShading roughness={0.6} metalness={0.3} />
						</mesh>
						<mesh position={[0, 2.6, 0]}>
							<boxGeometry args={[0.12, 4.6, 0.5]} />
							<meshBasicMaterial color={PALETTE.accent} toneMapped={false} />
						</mesh>
						<mesh position={[0, 5.4, 0]}>
							<octahedronGeometry args={[0.28, 0]} />
							<meshBasicMaterial color={PALETTE.accent} toneMapped={false} />
						</mesh>
					</group>
				);
			})}
		</group>
	);
};

export default Barrier;
