import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { PALETTE } from "../palette";

export const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
export const MONO = "Consolas, Menlo, 'Courier New', monospace";

/** Draws on a canvas and returns it as a texture (no font files to download) */
export const useCanvasTexture = (width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, deps: unknown[]) => {
	const texture = useMemo(() => {
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		const ctx = canvas.getContext("2d")!;
		draw(ctx);
		const tex = new THREE.CanvasTexture(canvas);
		tex.colorSpace = THREE.SRGBColorSpace;
		tex.anisotropy = 4;
		return tex;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, deps);
	useEffect(() => () => texture.dispose(), [texture]);
	return texture;
};

/* ---------- Hologram material: scanlines, flicker, the odd glitch ---------- */

const holoVertex = /* glsl */ `
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

const holoFragment = /* glsl */ `
	uniform sampler2D uMap;
	uniform float uTime;
	uniform vec3 uTint;
	varying vec2 vUv;

	float hash(float n) { return fract(sin(n) * 43758.5453); }

	void main() {
		vec2 uv = vUv;
		// Every few seconds a band of the image slips sideways
		float slot = floor(uTime * 2.0);
		float glitch = step(0.93, hash(slot)) * step(abs(uv.y - hash(slot + 1.0)), 0.06);
		uv.x += glitch * 0.03;

		vec4 tex = texture2D(uMap, uv);
		float scan = 0.82 + 0.18 * sin((uv.y + uTime * 0.12) * 220.0);
		float flicker = 0.92 + 0.08 * sin(uTime * 37.0) * sin(uTime * 11.0);
		float sweep = smoothstep(0.06, 0.0, abs(fract(uTime * 0.18) - uv.y)) * 0.5;

		vec3 col = tex.rgb * scan * flicker + uTint * sweep * tex.a;
		float alpha = clamp(tex.a * (0.85 * scan * flicker) + 0.06 + sweep * 0.3, 0.0, 1.0);
		gl_FragColor = vec4(col, alpha);
		#include <colorspace_fragment>
	}
`;

export const useHoloMaterial = (map: THREE.Texture) => {
	const material = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader: holoVertex,
				fragmentShader: holoFragment,
				transparent: true,
				depthWrite: false,
				side: THREE.DoubleSide,
				uniforms: { uMap: { value: map }, uTime: { value: 0 }, uTint: { value: new THREE.Color(PALETTE.accent) } },
			}),
		[map],
	);
	useFrame(({ clock }) => (material.uniforms.uTime.value = clock.elapsedTime));
	useEffect(() => () => material.dispose(), [material]);
	return material;
};

