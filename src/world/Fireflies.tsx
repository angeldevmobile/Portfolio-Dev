import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { PATH_END_Z, PATH_START_Z } from "./zones";
import { mulberry32, pathX } from "./lib/terrain";
import { surfaceHeightFn } from "./lib/surface";
import { PALETTE } from "./palette";
import { dayBlend } from "./state";

const vertexShader = /* glsl */ `
	uniform float uTime;
	uniform float uSize;
	uniform float uPixelRatio;
	attribute float aSeed;
	varying float vAlpha;

	void main() {
		vec3 p = position;
		// Lazy wandering loops, each firefly on its own clock
		p.x += sin(uTime * 0.35 + aSeed * 12.0) * 1.6;
		p.z += cos(uTime * 0.28 + aSeed * 9.0) * 1.6;
		p.y += sin(uTime * 0.6 + aSeed * 20.0) * 0.5;

		vec4 mv = modelViewMatrix * vec4(p, 1.0);
		gl_Position = projectionMatrix * mv;
		gl_PointSize = uSize * uPixelRatio / -mv.z;

		// Blink, and fade out with distance instead of fog
		float blink = pow(0.5 + 0.5 * sin(uTime * (1.2 + aSeed) + aSeed * 30.0), 3.0);
		vAlpha = blink * (1.0 - smoothstep(40.0, 110.0, -mv.z));
	}
`;

const fragmentShader = /* glsl */ `
	uniform vec3 uColor;
	varying float vAlpha;
	void main() {
		float d = length(gl_PointCoord - 0.5);
		float glow = pow(1.0 - smoothstep(0.0, 0.5, d), 2.0);
		gl_FragColor = vec4(uColor * glow * vAlpha, 1.0);
		#include <colorspace_fragment>
	}
`;

interface FirefliesProps {
	segments: number;
	count: number;
}

/** Soft glowing specks drifting over the grass along the trail */
const Fireflies: React.FC<FirefliesProps> = ({ segments, count }) => {
	const surface = surfaceHeightFn(segments);
	const dpr = useThree((s) => s.viewport.dpr);

	const geometry = useMemo(() => {
		const rng = mulberry32(99);
		const pos = new Float32Array(count * 3);
		const seed = new Float32Array(count);
		for (let i = 0; i < count; i++) {
			const z = PATH_END_Z + rng() * (PATH_START_Z - PATH_END_Z);
			const x = pathX(z) + (rng() * 2 - 1) * 22;
			pos.set([x, surface(x, z) + 0.6 + rng() * 2.4, z], i * 3);
			seed[i] = rng();
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
		geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
		return geo;
	}, [count, surface]);

	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader,
				fragmentShader,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				uniforms: {
					uTime: { value: 0 },
					uSize: { value: 220 },
					uPixelRatio: { value: 1 },
					uColor: { value: new THREE.Color(PALETTE.firefly) },
				},
			}),
		[],
	);

	const base = useMemo(() => new THREE.Color(PALETTE.firefly), []);

	useFrame(({ clock }) => {
		material.uniforms.uTime.value = clock.elapsedTime;
		// Fireflies are a night thing
		material.uniforms.uColor.value.copy(base).multiplyScalar(1 - dayBlend.value);
		material.uniforms.uPixelRatio.value = dpr;
	});

	useEffect(
		() => () => {
			geometry.dispose();
			material.dispose();
		},
		[geometry, material],
	);

	return <points geometry={geometry} material={material} frustumCulled={false} />;
};

export default Fireflies;
