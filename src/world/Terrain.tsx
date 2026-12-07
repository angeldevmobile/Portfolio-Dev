import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { WORLD_SIZE, heightAt, zonePeaks } from "./lib/terrain";
import { DAY, NIGHT, type TimeColors } from "./palette";
import { dayBlend } from "./state";

interface TerrainProps {
	segments: number;
}

/** Snow on the background range starts at this height (m) and fully covers by the next */
const SNOW_FROM = 44;
const SNOW_FULL = 56;
/** Zone mountains get a cap of their own: full inside this share of their radius, none past the next */
const CAP_FULL = 0.22;
const CAP_EDGE = 0.42;

/** Colour per triangle from its average height and steepness */
const paint = (pos: THREE.BufferAttribute, normal: THREE.BufferAttribute, palette: TimeColors) => {
	const stops = [palette.terrainValley, palette.terrainSlope, palette.terrainHigh, palette.terrainPeak].map(
		(c) => new THREE.Color(c),
	);
	const snow = new THREE.Color(palette.snow);
	const data = new Float32Array(pos.count * 3);
	const color = new THREE.Color();

	for (let i = 0; i < pos.count; i += 3) {
		const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
		const steep = 1 - normal.getY(i); // 0 flat, ~1 vertical
		const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
		const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;

		// 0 → 1 across the height range, nudged up on steep rock
		let t = THREE.MathUtils.clamp(y / 85 + steep * 0.25, 0, 1);
		// A little per-face jitter keeps the facets readable
		t = THREE.MathUtils.clamp(t + ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 0.04, 0, 1);

		const scaled = t * (stops.length - 1);
		const k = Math.min(stops.length - 2, Math.floor(scaled));
		color.copy(stops[k]).lerp(stops[k + 1], scaled - k);

		// Snow caps: above the snow line, on faces not too steep to hold it
		const jitter = ((Math.cos(i * 7.233) * 24634.6345) % 1) * 5;
		let cover = THREE.MathUtils.smoothstep(y + jitter, SNOW_FROM, SNOW_FULL);
		for (const p of zonePeaks) {
			const d = Math.hypot(cx - p.x, cz - p.z) / p.radius + jitter * 0.012;
			if (d < CAP_EDGE) cover = Math.max(cover, 1 - THREE.MathUtils.smoothstep(d, CAP_FULL, CAP_EDGE));
		}
		cover *= 1 - THREE.MathUtils.smoothstep(steep, 0.42, 0.68);
		if (cover > 0) color.lerp(snow, cover);

		for (let v = 0; v < 3; v++) color.toArray(data, (i + v) * 3);
	}
	return new THREE.BufferAttribute(data, 3);
};

/*
 * Low-poly mountain range. Built once from the pure height field, then made
 * non-indexed so every triangle gets its own flat colour and normal. It
 * carries a night and a day colouring; the shader blends them.
 */
const Terrain: React.FC<TerrainProps> = ({ segments }) => {
	const geometry = useMemo(() => {
		const plane = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
		plane.rotateX(-Math.PI / 2);

		const pos = plane.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < pos.count; i++) {
			pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
		}

		const flat = plane.toNonIndexed();
		plane.dispose();
		flat.computeVertexNormals();
		const p = flat.attributes.position as THREE.BufferAttribute;
		const n = flat.attributes.normal as THREE.BufferAttribute;
		flat.setAttribute("color", paint(p, n, NIGHT));
		flat.setAttribute("colorDay", paint(p, n, DAY));
		return flat;
	}, [segments]);

	const { material, uDay } = useMemo(() => {
		const uDay = { value: dayBlend.value };
		const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
		material.onBeforeCompile = (shader) => {
			shader.uniforms.uDay = uDay;
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", "#include <common>\nattribute vec3 colorDay;\nuniform float uDay;")
				.replace("#include <color_vertex>", "vColor = vec4(mix(color, colorDay, uDay), 1.0);");
		};
		return { material, uDay };
	}, []);

	useFrame(() => {
		uDay.value = dayBlend.value;
	});

	useEffect(
		() => () => {
			geometry.dispose();
			material.dispose();
		},
		[geometry, material],
	);

	return <mesh geometry={geometry} material={material} receiveShadow />;
};

export default Terrain;
