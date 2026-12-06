import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, useKeyboardControls } from "@react-three/drei";
import { CuboidCollider } from "@react-three/rapier";
import { EcctrlVehicle, ShapeCastWheel, type EcctrlVehicleHandle } from "ecctrl/vehicle";
import { useButtonStore, useJoystickStore } from "ecctrl/input";
import { JOYSTICK_ID, JUMP_BUTTON_ID, type Control } from "./controls";
import { PALETTE } from "./palette";
import { pathX } from "./lib/terrain";
import { PATH_END_Z, PATH_START_Z } from "./zones";
import { isPaused, useWorld } from "./state";

/*
 * Night rover: a physics car (suspension, steering, grip) from ecctrl's
 * vehicle system. Same keys as the robot: WASD drive/steer, Space brakes.
 */
const HALF = { w: 0.85, h: 0.32, l: 1.45 };
const WHEEL_R = 0.42;
/*
 * Each wheel's lowest point sits 12 cm above the chassis bottom, so its
 * suspension cast always starts clear of the ground: a cast that begins
 * inside the terrain is ignored by Rapier and the springs never push.
 */
const WHEEL_Y = WHEEL_R - HALF.h + 0.12;
const WHEELS: { pos: [number, number, number]; front: boolean }[] = [
	{ pos: [0.92, WHEEL_Y, 1.0], front: true },
	{ pos: [-0.92, WHEEL_Y, 1.0], front: true },
	{ pos: [0.92, WHEEL_Y, -1.0], front: false },
	{ pos: [-0.92, WHEEL_Y, -1.0], front: false },
];
const KILL_Y = -40;

/* The rover stays in the valley: a soft leash, not invisible walls */
const LEASH = 22; // metres either side of the path centre
const LEASH_SOUTH = PATH_START_Z + 6;
const LEASH_NORTH = PATH_END_Z - 30; // lets it reach the foot of Orion
const LEASH_PULL = 2.5; // m/s back towards the path per metre outside

const bodyMat = new THREE.MeshStandardMaterial({ color: "#46557a", flatShading: true, roughness: 0.45, metalness: 0.35 });
const darkMat = new THREE.MeshStandardMaterial({ color: "#161c2c", flatShading: true, roughness: 0.75 });
const glassMat = new THREE.MeshStandardMaterial({ color: "#070b16", roughness: 0.1, metalness: 0.85 });
const tireMat = new THREE.MeshStandardMaterial({ color: "#0c0f18", flatShading: true, roughness: 0.95 });
const rimMat = new THREE.MeshStandardMaterial({ color: "#8a98b8", flatShading: true, roughness: 0.4, metalness: 0.6 });
const accentMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });
const headMat = new THREE.MeshBasicMaterial({ color: "#e6fbff", toneMapped: false });
const tailMat = new THREE.MeshBasicMaterial({ color: "#ff4d6d", toneMapped: false });

const IDLE: Record<Control, boolean> = { forward: false, backward: false, leftward: false, rightward: false, jump: false, run: false };

const Wheel: React.FC = () => (
	<group rotation={[0, 0, Math.PI / 2]}>
		<mesh material={tireMat}>
			<cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.3, 12]} />
		</mesh>
		<mesh material={rimMat}>
			<cylinderGeometry args={[WHEEL_R * 0.55, WHEEL_R * 0.55, 0.32, 6]} />
		</mesh>
		<mesh>
			<torusGeometry args={[WHEEL_R * 0.58, 0.02, 4, 16]} />
			<meshBasicMaterial color={PALETTE.accent} toneMapped={false} />
		</mesh>
	</group>
);

const RoverBody: React.FC = () => {
	return (
		<group>
			{/* Chassis and fenders */}
			<RoundedBox args={[1.7, 0.5, 2.9]} radius={0.12} position={[0, 0.05, 0]} material={bodyMat} />
			<mesh position={[0, -0.18, 0]} material={darkMat}>
				<boxGeometry args={[1.5, 0.12, 2.6]} />
			</mesh>
			{/* Cabin */}
			<RoundedBox args={[1.42, 0.55, 1.4]} radius={0.1} position={[0, 0.55, -0.25]} material={bodyMat} />
			<mesh position={[0, 0.58, 0.46]} rotation={[-0.35, 0, 0]} material={glassMat}>
				<planeGeometry args={[1.3, 0.5]} />
			</mesh>
			{[-1, 1].map((s) => (
				<mesh key={s} position={[s * 0.715, 0.6, -0.25]} rotation={[0, s * Math.PI / 2, 0]} material={glassMat}>
					<planeGeometry args={[1.1, 0.36]} />
				</mesh>
			))}
			{/* Roof rack with a cyan light bar */}
			<mesh position={[0, 0.86, -0.25]} material={darkMat}>
				<boxGeometry args={[1.3, 0.06, 1.2]} />
			</mesh>
			<mesh position={[0, 0.93, 0.25]} material={accentMat}>
				<boxGeometry args={[1.1, 0.07, 0.08]} />
			</mesh>
			{/* Bumpers, headlights, tail lights */}
			<mesh position={[0, -0.05, 1.5]} material={darkMat}>
				<boxGeometry args={[1.6, 0.22, 0.14]} />
			</mesh>
			<mesh position={[0, -0.05, -1.5]} material={darkMat}>
				<boxGeometry args={[1.6, 0.22, 0.14]} />
			</mesh>
			{[-1, 1].map((s) => (
				<mesh key={`h${s}`} position={[s * 0.58, 0.14, 1.452]} material={headMat}>
					<planeGeometry args={[0.36, 0.12]} />
				</mesh>
			))}
			<mesh position={[0, 0.14, 1.452]} material={accentMat}>
				<planeGeometry args={[0.6, 0.03]} />
			</mesh>
			{[-1, 1].map((s) => (
				<mesh key={`t${s}`} position={[s * 0.6, 0.14, -1.452]} rotation={[0, Math.PI, 0]} material={tailMat}>
					<planeGeometry args={[0.3, 0.08]} />
				</mesh>
			))}
			{/* Antenna */}
			<mesh position={[-0.55, 1.2, -0.75]} material={darkMat}>
				<cylinderGeometry args={[0.012, 0.015, 0.7, 5]} />
			</mesh>
			<mesh position={[-0.55, 1.56, -0.75]} material={accentMat}>
				<sphereGeometry args={[0.04, 8, 6]} />
			</mesh>

			<pointLight position={[0, -0.4, 0]} color={PALETTE.accent} intensity={3} distance={5} decay={2} />
		</group>
	);
};

interface RoverProps {
	handle: React.RefObject<EcctrlVehicleHandle | null>;
	position: [number, number, number];
	/** Heading (rotation about y) to start with */
	yaw: number;
}

const Rover: React.FC<RoverProps> = ({ handle, position, yaw }) => {
	const [, getKeys] = useKeyboardControls<Control>();
	const upsideDown = useRef(0);

	/*
	 * ecctrl reads gravity in the vehicle's useFrame, but R3F runs children's
	 * useFrame first: on the very first frame the wheels divide by a gravity of
	 * 0 and their spin turns NaN for good (the car never drives, and the NaN
	 * impulses can crash Rapier). Mounting the wheels once the vehicle has read
	 * gravity puts their useFrame after the vehicle's.
	 */
	const [wheelsReady, setWheelsReady] = useState(false);

	useFrame((_, delta) => {
		const car = handle.current;
		if (!car) return;
		if (!wheelsReady) {
			if (car.gravityMag > 0) setWheelsReady(true);
			return;
		}
		const reading = isPaused(useWorld.getState());
		const keys = reading ? IDLE : getKeys();
		const stick = reading ? undefined : useJoystickStore.getState().joysticks[JOYSTICK_ID];
		const brake = useButtonStore.getState().buttons[JUMP_BUTTON_ID];

		car.setMovement({
			forward: keys.forward,
			backward: keys.backward,
			steerLeft: keys.leftward,
			steerRight: keys.rightward,
			// No throttle: hold the car so it doesn't roll down the valley
			brake: reading || keys.jump || !!brake || (!keys.forward && !keys.backward && !stick?.active),
			joystickL: stick?.active ? { x: stick.x, y: stick.y } : { x: 0, y: 0 },
		});

		// Outside the valley: drop the outward speed and steer it back in
		const p0 = car.currPos;
		const off = p0.x - pathX(p0.z);
		const outX = Math.abs(off) - LEASH;
		const outZ = p0.z > LEASH_SOUTH ? p0.z - LEASH_SOUTH : p0.z < LEASH_NORTH ? p0.z - LEASH_NORTH : 0;
		if (outX > 0 || outZ !== 0) {
			const v = car.body.linvel();
			let vx = v.x;
			let vz = v.z;
			if (outX > 0) {
				const back = -Math.sign(off);
				vx = back > 0 ? Math.max(vx, outX * LEASH_PULL) : Math.min(vx, -outX * LEASH_PULL);
			}
			if (outZ > 0) vz = Math.min(vz, -outZ * LEASH_PULL);
			if (outZ < 0) vz = Math.max(vz, -outZ * LEASH_PULL);
			car.body.setLinvel({ x: vx, y: v.y, z: vz }, true);
		}

		// Flipped over for a moment, or fell out of the world: put it back on its wheels
		upsideDown.current = car.bodyYAxis.y < 0.3 ? upsideDown.current + delta : 0;
		if (upsideDown.current > 1.5 || car.currPos.y < KILL_Y) {
			const p = car.currPos;
			const heading = Math.atan2(car.bodyZAxis.x, car.bodyZAxis.z);
			const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
			car.body.setTranslation({ x: p.x, y: Math.max(p.y, 0) + 2, z: p.z }, true);
			car.body.setRotation(q, true);
			car.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
			car.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
			upsideDown.current = 0;
		}
	});

	return (
		<EcctrlVehicle
			ref={handle}
			position={position}
			rotation={[0, yaw, 0]}
			// A sleeping body gets no wheel impulses: it would stay parked on its chassis
			canSleep={false}
			carConfig={{ engineHorsepower: 10, gearRatios: [14], maxSteerAngle: Math.PI / 5 }}>
			<CuboidCollider args={[HALF.w, HALF.h, HALF.l]} density={2.4} />
			{wheelsReady && WHEELS.map(({ pos, front }, i) => (
				<ShapeCastWheel
					key={i}
					position={pos}
					driveWheel
					steerWheel={front}
					brakeWheel
					rayShapeR={WHEEL_R}
					rayShapeH={0.3}
					rayLength={0.5}
					springK={220}
					dampingC={18}
					wheelModelRadius={WHEEL_R}>
					<Wheel />
				</ShapeCastWheel>
			))}
			<RoverBody />
		</EcctrlVehicle>
	);
};

/*
 * The headlight beam lives in the scene permanently and only follows the
 * rover while it's driven (intensity 0 otherwise). Adding or removing a light
 * makes three.js recompile every material, a multi-second hitch on slow GPUs
 * that was long enough to destabilise the physics when switching explorer.
 */
export const Headlights: React.FC<{ rover: React.RefObject<EcctrlVehicleHandle | null>; on: boolean }> = ({ rover, on }) => {
	const spot = useRef<THREE.SpotLight>(null);
	const target = useMemo(() => new THREE.Object3D(), []);
	useEffect(() => {
		if (spot.current) spot.current.target = target;
	}, [target]);

	useFrame(() => {
		const light = spot.current;
		const car = rover.current;
		if (!light) return;
		if (!on || !car) {
			light.intensity = 0;
			return;
		}
		const fwd = car.bodyZAxis;
		const up = car.bodyYAxis;
		light.intensity = 60;
		light.position.copy(car.currPos).addScaledVector(fwd, 1.6).addScaledVector(up, 0.2);
		target.position.copy(car.currPos).addScaledVector(fwd, 13).addScaledVector(up, -1.5);
	});

	return (
		<>
			<spotLight ref={spot} color="#dff7ff" intensity={0} distance={30} angle={0.55} penumbra={0.6} decay={1.6} />
			<primitive object={target} />
		</>
	);
};

export default Rover;
