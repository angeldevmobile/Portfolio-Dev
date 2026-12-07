import React, { useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { dayBlend, viewBlend } from "./state";

/*
 * Night ambience: now and then a shooting star streaks across the part of
 * the sky the camera is looking at. Each one is a two-point line (bright
 * head, transparent tail) far out on the sky; nothing at all by day.
 */

const COUNT = 2;
const DISTANCE = 460;

interface Streak {
	start: number;
	duration: number;
	from: THREE.Vector3;
	dir: THREE.Vector3;
	speed: number;
	tail: number;
}

const ShootingStars: React.FC = () => {
	const { lines, streaks } = useMemo(() => {
		const lines = Array.from({ length: COUNT }, () => {
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(6), 3));
			// Head white-cyan and opaque, tail fading out
			geo.setAttribute("color", new THREE.Float32BufferAttribute([0.92, 1, 1, 1, 0.5, 0.85, 1, 0], 4));
			const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 });
			const line = new THREE.Line(geo, mat);
			line.frustumCulled = false;
			line.renderOrder = -1;
			return line;
		});
		// Staggered first appearances
		const streaks: Streak[] = lines.map((_, i) => ({
			start: 6 + i * 7,
			duration: 0,
			from: new THREE.Vector3(),
			dir: new THREE.Vector3(),
			speed: 0,
			tail: 0,
		}));
		return { lines, streaks };
	}, []);

	const look = useMemo(() => new THREE.Vector3(), []);
	const head = useMemo(() => new THREE.Vector3(), []);

	useFrame(({ clock, camera }) => {
		const t = clock.elapsedTime;
		const night = (1 - dayBlend.value) * (1 - viewBlend.value);
		lines.forEach((line, i) => {
			const s = streaks[i];
			const mat = line.material as THREE.LineBasicMaterial;
			if (t < s.start || night < 0.05) {
				mat.opacity = 0;
				return;
			}
			// Starting: in the upper part of the view, out on the sky (never below 8° up)
			if (s.duration === 0) {
				look.set((Math.random() - 0.5) * 1.4, 0.45 + Math.random() * 0.45, 0.5).unproject(camera).sub(camera.position).normalize();
				const yaw = Math.atan2(look.x, look.z);
				const el = Math.max(0.14, Math.asin(THREE.MathUtils.clamp(look.y, -1, 1)));
				s.from.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el)).multiplyScalar(DISTANCE).add(camera.position);
				// Across and a little down
				const side = Math.random() < 0.5 ? -1 : 1;
				s.dir.set(Math.cos(yaw) * side, -0.18 - Math.random() * 0.17, -Math.sin(yaw) * side).normalize();
				s.duration = 0.7 + Math.random() * 0.6;
				s.speed = 140 + Math.random() * 90;
				s.tail = 28 + Math.random() * 20;
			}
			const u = (t - s.start) / s.duration;
			if (u >= 1) {
				// Rest a while, then another
				mat.opacity = 0;
				s.start = t + 5 + Math.random() * 12;
				s.duration = 0;
				return;
			}
			head.copy(s.dir).multiplyScalar(s.speed * s.duration * u).add(s.from);
			const pos = line.geometry.getAttribute("position") as THREE.BufferAttribute;
			pos.setXYZ(0, head.x, head.y, head.z);
			const len = s.tail * Math.min(1, u * 4);
			pos.setXYZ(1, head.x - s.dir.x * len, head.y - s.dir.y * len, head.z - s.dir.z * len);
			pos.needsUpdate = true;
			mat.opacity = night * Math.sin(Math.PI * Math.min(1, u * 1.15));
		});
	});

	return (
		<>
			{lines.map((line, i) => (
				<primitive key={i} object={line} />
			))}
		</>
	);
};

export default ShootingStars;
