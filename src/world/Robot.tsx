import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { PALETTE } from "./palette";
import { FRAGMENT_COUNT, useWorld } from "./state";

/*
 * Placeholder explorer built from primitives until there's a real model.
 * Blue-grey shell like the mountains; cyan (the AI accent) only on the eyes,
 * the antenna tips, the chest LEDs and the hover ring. Faces +z (ecctrl's forward).
 *
 * `bottom` is where the feet should sit relative to the physics body centre.
 */
interface RobotProps {
	bottom: number;
	/** 0 idle → 1 running; drives the bob, the lean and the antenna sway */
	speed?: React.MutableRefObject<number>;
}

const SHELL = "#5f6f94";
const DARK = "#222a40";
const SCREEN = "#05070f";
const ACCENT = new THREE.Color(PALETTE.accent);
const DIM = new THREE.Color(PALETTE.accent).multiplyScalar(0.12);

/** Shared materials: one instance each, not one per mesh */
const shellMat = new THREE.MeshStandardMaterial({ color: SHELL, flatShading: true, roughness: 0.45, metalness: 0.25 });
/**
 * The reward for finding every data fragment. Pale and only half metallic:
 * on a deep, fully metallic gold the robot's own cyan light turns green.
 */
const GOLD = "#f0c67a";

/** Same material, new values: no shader recompile */
const paintShell = (gold: boolean) => {
	shellMat.color.set(gold ? GOLD : SHELL);
	shellMat.metalness = gold ? 0.45 : 0.25;
	shellMat.roughness = gold ? 0.35 : 0.45;
};
const darkMat = new THREE.MeshStandardMaterial({ color: DARK, flatShading: true, roughness: 0.7, metalness: 0.1 });
const screenMat = new THREE.MeshStandardMaterial({ color: SCREEN, roughness: 0.15, metalness: 0.6 });

const Robot: React.FC<RobotProps> = ({ bottom, speed }) => {
	const rig = useRef<THREE.Group>(null);
	const body = useRef<THREE.Group>(null);
	const eyes = useRef<THREE.Group>(null);
	const antennaL = useRef<THREE.Group>(null);
	const antennaR = useRef<THREE.Group>(null);
	const tipL = useRef<THREE.MeshBasicMaterial>(null);
	const tipR = useRef<THREE.MeshBasicMaterial>(null);
	const leds = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
	const ring = useRef<THREE.MeshBasicMaterial>(null);

	// Golden once every fragment has been found
	useEffect(() => {
		const golden = (s: { fragments: Record<string, true> }) => Object.keys(s.fragments).length >= FRAGMENT_COUNT;
		paintShell(golden(useWorld.getState()));
		return useWorld.subscribe((s, prev) => {
			if (golden(s) !== golden(prev)) paintShell(golden(s));
		});
	}, []);

	// Blink schedule: a quick blink every 2.5–5.5 s, sometimes a double one
	const nextBlink = useRef(2);
	const blinkStart = useRef(-1);
	const doubleBlink = useRef(false);

	useFrame(({ clock }) => {
		const t = clock.elapsedTime;
		const s = speed?.current ?? 0;

		if (rig.current) {
			rig.current.position.y = bottom + Math.abs(Math.sin(t * (6 + s * 6))) * 0.08 * s + Math.sin(t * 2) * 0.035;
		}
		// Leans into the run
		if (body.current) body.current.rotation.x = s * 0.18;

		// Antennas sway with movement, out of phase
		if (antennaL.current) antennaL.current.rotation.x = -0.25 * s + Math.sin(t * 3.1) * 0.08;
		if (antennaR.current) antennaR.current.rotation.x = -0.25 * s + Math.sin(t * 3.1 + 1.4) * 0.08;

		// Antenna tips blink: left a slow pulse, right a short double flash
		tipL.current?.color.lerpColors(DIM, ACCENT, Math.sin(t * 2.2) > -0.2 ? 1 : 0.15);
		const r = t % 1.6;
		tipR.current?.color.lerpColors(DIM, ACCENT, r < 0.1 || (r > 0.22 && r < 0.32) ? 1 : 0.15);

		// Chest LEDs chase upward
		leds.current.forEach((m, i) => m?.color.lerpColors(DIM, ACCENT, Math.floor(t * 4) % 4 === i ? 1 : 0.25));
		if (ring.current) ring.current.opacity = 0.3 + Math.sin(t * 3) * 0.1 + s * 0.25;

		// Eyes
		if (t > nextBlink.current) {
			blinkStart.current = t;
			doubleBlink.current = Math.random() < 0.25;
			nextBlink.current = t + 2.5 + Math.random() * 3;
		}
		const since = t - blinkStart.current;
		let open = 1;
		if (since >= 0 && since < 0.14) open = Math.abs(Math.cos((since / 0.14) * Math.PI));
		else if (doubleBlink.current && since >= 0.2 && since < 0.34) open = Math.abs(Math.cos(((since - 0.2) / 0.14) * Math.PI));
		if (eyes.current) {
			eyes.current.scale.y = Math.max(0.08, open);
			// Glances around a little when idle
			eyes.current.position.x = Math.sin(t * 0.7) * 0.025 * (1 - s);
		}
	});

	return (
		<group ref={rig} position={[0, bottom, 0]}>
			{/* Hover base */}
			<mesh position={[0, 0.2, 0]} material={darkMat}>
				<cylinderGeometry args={[0.3, 0.42, 0.26, 10]} />
			</mesh>
			<mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<ringGeometry args={[0.18, 0.4, 24]} />
				<meshBasicMaterial ref={ring} color={PALETTE.accent} transparent opacity={0.35} toneMapped={false} />
			</mesh>

			<group ref={body} position={[0, 0.3, 0]}>
				{/* Torso */}
				<mesh position={[0, 0.5, 0]} material={shellMat}>
					<capsuleGeometry args={[0.38, 0.42, 6, 10]} />
				</mesh>
				{/* Belt between base and torso */}
				<mesh position={[0, 0.12, 0]} material={darkMat}>
					<cylinderGeometry args={[0.33, 0.3, 0.12, 10]} />
				</mesh>

				{/* Chest panel with a row of LEDs */}
				<RoundedBox args={[0.42, 0.34, 0.08]} radius={0.03} position={[0, 0.58, 0.34]} material={screenMat} />
				{[0, 1, 2, 3].map((i) => (
					<mesh key={i} position={[-0.12 + i * 0.08, 0.5, 0.385]}>
						<circleGeometry args={[0.022, 10]} />
						<meshBasicMaterial
							ref={(m) => {
								leds.current[i] = m;
							}}
							color={PALETTE.accent}
							toneMapped={false}
						/>
					</mesh>
				))}
				<mesh position={[0, 0.64, 0.385]}>
					<circleGeometry args={[0.06, 6]} />
					<meshBasicMaterial color={PALETTE.accent} toneMapped={false} />
				</mesh>

				{/* Backpack */}
				<RoundedBox args={[0.42, 0.42, 0.18]} radius={0.05} position={[0, 0.6, -0.36]} material={darkMat} />

				{/* Arms: shoulder ball, upper arm, hand */}
				{[-1, 1].map((side) => (
					<group key={side} position={[side * 0.46, 0.78, 0]} rotation={[0, 0, side * 0.12]}>
						<mesh material={darkMat}>
							<sphereGeometry args={[0.12, 8, 6]} />
						</mesh>
						<mesh position={[0, -0.26, 0]} material={shellMat}>
							<capsuleGeometry args={[0.08, 0.3, 4, 8]} />
						</mesh>
						<mesh position={[0, -0.52, 0.02]} material={darkMat}>
							<sphereGeometry args={[0.1, 8, 6]} />
						</mesh>
					</group>
				))}

				{/* Neck */}
				<mesh position={[0, 1.02, 0]} material={darkMat}>
					<cylinderGeometry args={[0.1, 0.13, 0.14, 8]} />
				</mesh>

				{/* Head */}
				<group position={[0, 1.35, 0]}>
					<RoundedBox args={[0.78, 0.56, 0.62]} radius={0.12} smoothness={3} material={shellMat} />
					{/* Face screen */}
					<RoundedBox args={[0.6, 0.38, 0.06]} radius={0.06} position={[0, -0.01, 0.3]} material={screenMat} />
					{/* Eyes */}
					<group ref={eyes} position={[0, 0, 0.336]}>
						{[-1, 1].map((side) => (
							<mesh key={side} position={[side * 0.13, 0.01, 0]}>
								<capsuleGeometry args={[0.045, 0.08, 4, 10]} />
								<meshBasicMaterial color={PALETTE.accent} toneMapped={false} />
							</mesh>
						))}
					</group>

					{/* Ears */}
					{[-1, 1].map((side) => (
						<group key={side} position={[side * 0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
							<mesh material={darkMat}>
								<cylinderGeometry args={[0.13, 0.13, 0.08, 12]} />
							</mesh>
							<mesh position={[0, -side * 0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
								<ringGeometry args={[0.06, 0.09, 16]} />
								<meshBasicMaterial color={PALETTE.accent} toneMapped={false} side={THREE.DoubleSide} />
							</mesh>
						</group>
					))}

					{/* Two antennas in a V, each with a blinking dot */}
					{[
						{ side: -1, group: antennaL, tip: tipL, h: 0.42 },
						{ side: 1, group: antennaR, tip: tipR, h: 0.32 },
					].map(({ side, group, tip, h }) => (
						<group key={side} ref={group} position={[side * 0.2, 0.26, -0.05]} rotation={[0, 0, side * -0.28]}>
							<mesh position={[0, 0.04, 0]} material={darkMat}>
								<cylinderGeometry args={[0.05, 0.06, 0.06, 8]} />
							</mesh>
							<mesh position={[0, h / 2, 0]} material={darkMat}>
								<cylinderGeometry args={[0.014, 0.018, h, 6]} />
							</mesh>
							<mesh position={[0, h + 0.03, 0]}>
								<sphereGeometry args={[0.05, 12, 10]} />
								<meshBasicMaterial ref={tip} color={PALETTE.accent} toneMapped={false} />
							</mesh>
						</group>
					))}
				</group>
			</group>

			{/* Cyan glow on the ground around the explorer (low and in front, so it doesn't wash out the chest) */}
			<pointLight position={[0, 0.25, 0.7]} color={PALETTE.accent} intensity={4} distance={6} decay={2} />
		</group>
	);
};

export default Robot;
