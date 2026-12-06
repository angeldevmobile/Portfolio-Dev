import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { dayBlend } from "./state";
import { blendColor } from "./palette";

interface SkyProps {
	/** Where the moon (by night) and the sun (by day) sit */
	direction: THREE.Vector3;
	stars: number;
}

const vertexShader = /* glsl */ `
	varying vec3 vDir;
	void main() {
		vDir = normalize(position);
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

const fragmentShader = /* glsl */ `
	uniform vec3 uZenith;
	uniform vec3 uHorizon;
	uniform vec3 uGlowColor;
	uniform vec3 uSunDir;
	uniform float uDay;
	varying vec3 vDir;
	void main() {
		float h = clamp(vDir.y, 0.0, 1.0);
		vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
		// Halo around the moon (tight) or the sun (wide and bright)
		float d = max(dot(normalize(vDir), uSunDir), 0.0);
		float glow = mix(pow(d, 24.0) * 0.35, pow(d, 8.0) * 0.55 + pow(d, 180.0), uDay);
		col += uGlowColor * glow;
		gl_FragColor = vec4(col, 1.0);
		#include <colorspace_fragment>
	}
`;

const SKY_RADIUS = 900;
const CELESTIAL_DISTANCE = 700;

/** Gradient dome, stars and the moon/sun, blended by the time of day. Unaffected by fog. */
const Sky: React.FC<SkyProps> = ({ direction, stars }) => {
	const stars_ = useRef<THREE.Points>(null);
	const celestial = useRef<THREE.MeshBasicMaterial>(null);
	const celestialMesh = useRef<THREE.Mesh>(null);

	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader,
				fragmentShader,
				side: THREE.BackSide,
				depthWrite: false,
				fog: false,
				uniforms: {
					uZenith: { value: new THREE.Color() },
					uHorizon: { value: new THREE.Color() },
					uGlowColor: { value: new THREE.Color() },
					uSunDir: { value: direction.clone().normalize() },
					uDay: { value: 0 },
				},
			}),
		[direction],
	);

	useFrame(() => {
		const t = dayBlend.value;
		const u = material.uniforms;
		blendColor("skyZenith", t, u.uZenith.value);
		blendColor("skyHorizon", t, u.uHorizon.value);
		blendColor("skyGlow", t, u.uGlowColor.value);
		u.uDay.value = t;
		if (stars_.current) stars_.current.visible = t < 0.55;
		if (celestial.current) blendColor("celestial", t, celestial.current.color);
		// The sun reads bigger than the moon
		celestialMesh.current?.scale.setScalar(1 + t * 0.6);
	});

	return (
		<group>
			<mesh renderOrder={-1} material={material}>
				<sphereGeometry args={[SKY_RADIUS, 32, 16]} />
			</mesh>

			<Stars ref={stars_} radius={420} depth={120} count={stars} factor={5} saturation={0} fade speed={0.4} />

			<mesh ref={celestialMesh} position={direction.clone().normalize().multiplyScalar(CELESTIAL_DISTANCE)}>
				<sphereGeometry args={[16, 24, 24]} />
				<meshBasicMaterial ref={celestial} fog={false} toneMapped={false} />
			</mesh>
		</group>
	);
};

export default Sky;
