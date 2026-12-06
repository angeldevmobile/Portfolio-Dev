import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mulberry32, zonePeaks } from "./lib/terrain";
import { dayBlend, useWorld } from "./state";
import { PALETTE } from "./palette";

/*
 * One constellation above each zone's mountain, out beyond the peak. Dim
 * stars until you open the zone's terminal; then the stars brighten and the
 * lines draw in. Orion gets the real asterism, the others a shape of their own.
 */

type Shape = { stars: [number, number, number][]; lines: [number, number][] };

/* Orion as seen from Earth: x right, y up, z = brightness */
const ORION: Shape = {
	stars: [
		[0.0, 1.55, 0.6], // Meissa
		[-0.75, 1.0, 1.0], // Betelgeuse
		[0.6, 0.9, 0.8], // Bellatrix
		[-0.28, 0.0, 0.8], // Alnitak
		[0.0, 0.05, 0.85], // Alnilam
		[0.27, 0.12, 0.75], // Mintaka
		[-0.6, -1.05, 0.75], // Saiph
		[0.7, -0.95, 1.0], // Rigel
	],
	lines: [
		[0, 1],
		[0, 2],
		[1, 3],
		[2, 5],
		[3, 4],
		[4, 5],
		[3, 6],
		[5, 7],
	],
};

/** A random walk of 5–7 stars with the odd branch, centred on 0 */
const randomShape = (seed: number): Shape => {
	const rand = mulberry32(seed);
	const n = 5 + Math.floor(rand() * 3);
	const stars: [number, number, number][] = [[0, 0, 0.9]];
	const lines: [number, number][] = [];
	let angle = rand() * Math.PI * 2;
	for (let i = 1; i < n; i++) {
		// Mostly follow on from the last star; sometimes branch off an earlier one
		const from = rand() < 0.25 && i > 2 ? Math.floor(rand() * (i - 1)) : i - 1;
		angle += (rand() - 0.5) * 2.2;
		const len = 0.55 + rand() * 0.5;
		const [fx, fy] = stars[from];
		stars.push([fx + Math.cos(angle) * len, fy + Math.sin(angle) * len, 0.45 + rand() * 0.55]);
		lines.push([from, i]);
	}
	const cx = stars.reduce((s, p) => s + p[0], 0) / n;
	const cy = stars.reduce((s, p) => s + p[1], 0) / n;
	return { stars: stars.map(([x, y, b]) => [x - cx, y - cy, b]), lines };
};

const starVertex = /* glsl */ `
	attribute float aBright;
	uniform float uLit;
	uniform float uTime;
	uniform float uPixelRatio;
	varying float vAlpha;
	void main() {
		float twinkle = 0.85 + 0.15 * sin(uTime * 2.3 + position.x * 7.0 + position.y * 3.0);
		vAlpha = mix(0.35, 1.0, uLit) * aBright * twinkle;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
		gl_PointSize = (5.0 + aBright * 7.0) * (1.0 + uLit * 0.8) * uPixelRatio;
	}
`;

const starFragment = /* glsl */ `
	uniform vec3 uColor;
	uniform float uLit;
	uniform float uFade;
	varying float vAlpha;
	void main() {
		float d = length(gl_PointCoord - 0.5);
		float glow = pow(1.0 - smoothstep(0.0, 0.5, d), 2.2);
		float core = 1.0 - smoothstep(0.0, 0.12, d);
		vec3 col = mix(vec3(0.85, 0.9, 1.0), uColor, uLit * 0.6) + vec3(core);
		gl_FragColor = vec4(col * glow * vAlpha * uFade, 1.0);
		#include <colorspace_fragment>
	}
`;

/** Distance beyond the peak, height above it, and size of each constellation */
const OUT = 160;
const UP = 60;
const SPAN = 15;
const ORION_SPAN = 26;

interface Item {
	zoneId: string;
	center: THREE.Vector3;
	points: THREE.Points;
	lines: THREE.LineSegments;
	lit: number;
}

/** Where a zone's constellation hangs in the sky (Orion: further north and higher) */
export const constellationCenter = (zoneId: string) => {
	const peak = zonePeaks.find((p) => p.id === zoneId)!;
	return peak.side === 0
		? new THREE.Vector3(peak.x, peak.height + UP + 20, peak.z - OUT)
		: new THREE.Vector3(peak.x + peak.side * OUT, peak.height + UP, peak.z);
};

const Constellations: React.FC<{ zoneIds: string[] }> = ({ zoneIds }) => {
	const groups = useRef<(THREE.Group | null)[]>([]);

	const items = useMemo<Item[]>(
		() =>
			zoneIds.map((zoneId, i) => {
				const peak = zonePeaks.find((p) => p.id === zoneId)!;
				const orion = peak.side === 0;
				const shape = orion ? ORION : randomShape(977 * (i + 1) + 13);
				const span = orion ? ORION_SPAN : SPAN;

				// Out beyond the peak, away from the path (Orion: further north)
				const center = constellationCenter(zoneId);

				const pos = new Float32Array(shape.stars.length * 3);
				const bright = new Float32Array(shape.stars.length);
				shape.stars.forEach(([x, y, b], k) => {
					pos.set([x * span, y * span, 0], k * 3);
					bright[k] = b;
				});
				const starGeo = new THREE.BufferGeometry();
				starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
				starGeo.setAttribute("aBright", new THREE.BufferAttribute(bright, 1));
				const starMat = new THREE.ShaderMaterial({
					vertexShader: starVertex,
					fragmentShader: starFragment,
					transparent: true,
					depthWrite: false,
					blending: THREE.AdditiveBlending,
					uniforms: {
						uLit: { value: 0 },
						uTime: { value: 0 },
						uFade: { value: 1 },
						uPixelRatio: { value: 1 },
						uColor: { value: new THREE.Color(PALETTE.accent) },
					},
				});

				const linePos: number[] = [];
				for (const [a, b] of shape.lines) {
					const [ax, ay] = shape.stars[a];
					const [bx, by] = shape.stars[b];
					linePos.push(ax * span, ay * span, 0, bx * span, by * span, 0);
				}
				const lineGeo = new THREE.BufferGeometry();
				lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePos, 3));
				const lineMat = new THREE.LineBasicMaterial({
					color: PALETTE.accent,
					transparent: true,
					opacity: 0,
					depthWrite: false,
					blending: THREE.AdditiveBlending,
					fog: false,
					toneMapped: false,
				});

				return {
					zoneId,
					center,
					points: new THREE.Points(starGeo, starMat),
					lines: new THREE.LineSegments(lineGeo, lineMat),
					lit: 0,
				};
			}),
		[zoneIds],
	);

	useFrame(({ clock, camera, viewport }, delta) => {
		const { visited } = useWorld.getState();
		// Gone by day, like the other stars
		const fade = 1 - THREE.MathUtils.smoothstep(dayBlend.value, 0.1, 0.55);
		items.forEach((it, i) => {
			const target = visited[it.zoneId] ? 1 : 0;
			it.lit += (target - it.lit) * (1 - Math.exp(-delta * 1.6));
			const mat = it.points.material as THREE.ShaderMaterial;
			mat.uniforms.uLit.value = it.lit;
			mat.uniforms.uTime.value = clock.elapsedTime;
			mat.uniforms.uFade.value = fade;
			mat.uniforms.uPixelRatio.value = viewport.dpr;
			(it.lines.material as THREE.LineBasicMaterial).opacity = it.lit * 0.55 * fade;
			// Face the viewer, like a picture on the sky
			groups.current[i]?.lookAt(camera.position);
		});
	});

	useEffect(
		() => () => {
			for (const it of items) {
				it.points.geometry.dispose();
				(it.points.material as THREE.Material).dispose();
				it.lines.geometry.dispose();
				(it.lines.material as THREE.Material).dispose();
			}
		},
		[items],
	);

	return (
		<>
			{items.map((it, i) => (
				<group
					key={it.zoneId}
					position={it.center}
					ref={(g) => {
						groups.current[i] = g;
					}}>
					<primitive object={it.lines} />
					<primitive object={it.points} />
				</group>
			))}
		</>
	);
};

export default Constellations;
