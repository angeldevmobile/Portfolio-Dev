import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, useKeyboardControls } from "@react-three/drei";
import { CuboidCollider } from "@react-three/rapier";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EcctrlVehicle, ShapeCastWheel, type EcctrlVehicleHandle } from "ecctrl/vehicle";
import { useButtonStore, useJoystickStore } from "ecctrl/input";
import { JOYSTICK_ID, JUMP_BUTTON_ID, type Control } from "./controls";
import { PALETTE } from "./palette";
import { pathX } from "./lib/terrain";
import { clearingDistance, nearestTrail } from "./lib/trails";
import { PATH_END_Z, PATH_START_Z } from "./zones";
import { isPaused, useWorld } from "./state";

/*
 * Night rover: a physics car (suspension, steering, grip) from ecctrl's
 * vehicle system. Same keys as the robot: WASD drive/steer, Space brakes.
 */
const HALF = { w: 0.85, h: 0.32, l: 1.45 };
const WHEEL_R = 0.45;
const TIRE_W = 0.36;
/*
 * Each wheel's lowest point sits 12 cm above the chassis bottom, so its
 * suspension cast always starts clear of the ground: a cast that begins
 * inside the terrain is ignored by Rapier and the springs never push.
 */
const WHEEL_Y = WHEEL_R - HALF.h + 0.12;
const TRACK = 0.95; // wheel centres either side of the middle
const AXLE = 1.0; // front / rear axle distance from the middle
const WHEELS: { pos: [number, number, number]; front: boolean }[] = [
	{ pos: [TRACK, WHEEL_Y, AXLE], front: true },
	{ pos: [-TRACK, WHEEL_Y, AXLE], front: true },
	{ pos: [TRACK, WHEEL_Y, -AXLE], front: false },
	{ pos: [-TRACK, WHEEL_Y, -AXLE], front: false },
];
/** Where the wheel centres rest under the car's weight (for the fender arches) */
const WHEEL_REST_Y = -0.15;
const KILL_Y = -40;

/*
 * Mass set by hand: same weight as the chassis box, but the centre of mass
 * sits low and the inertia is generous, so the body doesn't rock on every
 * facet of the terrain.
 */
const MASS = 7.6;
const MASS_PROPS = {
	mass: MASS,
	centerOfMass: { x: 0, y: -0.28, z: 0 },
	principalAngularInertia: { x: 8.5, y: 10.5, z: 3.6 },
	angularInertiaLocalFrame: { x: 0, y: 0, z: 0, w: 1 },
};

/* The rover stays in the valley: a soft leash, not invisible walls */
const LEASH = 22; // metres either side of the path centre
const LEASH_SOUTH = PATH_START_Z + 6;
const LEASH_NORTH = PATH_END_Z - 30; // lets it reach the foot of Orion
const LEASH_PULL = 2.5; // m/s back towards the path per metre outside
const TRAIL_LEASH = 9; // the side trails and their clearings are part of the valley too

/* Body colour: one constant, easy to change */
const PAINT = "#d23c3c";
const paintMat = new THREE.MeshStandardMaterial({ color: PAINT, flatShading: true, roughness: 0.42, metalness: 0.2 });
const trimMat = new THREE.MeshStandardMaterial({ color: "#1a1d26", flatShading: true, roughness: 0.7, metalness: 0.2 });
const steelMat = new THREE.MeshStandardMaterial({ color: "#5b6274", flatShading: true, roughness: 0.4, metalness: 0.6 });
const glassMat = new THREE.MeshStandardMaterial({ color: "#20324f", roughness: 0.12, metalness: 0.7 });
const tireMat = new THREE.MeshStandardMaterial({ color: "#14161c", flatShading: true, roughness: 0.95 });
const accentMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });
const lampMat = new THREE.MeshBasicMaterial({ color: "#ffb347", toneMapped: false });
const headMat = new THREE.MeshBasicMaterial({ color: "#fff4dc", toneMapped: false });
const tailMat = new THREE.MeshBasicMaterial({ color: "#ff3355", toneMapped: false });

/* ---------- Shared geometry, built once ---------- */

/** Chunky tyre: a drum with square tread blocks round it, axis along y */
const tireGeo = (() => {
	const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(WHEEL_R * 0.9, WHEEL_R * 0.9, TIRE_W, 16)];
	const blocks = 14;
	for (let i = 0; i < blocks; i++) {
		const a = (i / blocks) * Math.PI * 2;
		// Two staggered rows of blocks, like an off-road tread
		for (const side of [-1, 1]) {
			const b = new THREE.BoxGeometry(0.15, TIRE_W * 0.46, WHEEL_R * 0.16);
			const r = WHEEL_R * 0.92;
			b.translate(0, side * TIRE_W * 0.25, 0);
			b.rotateY(a + (side > 0 ? 0.11 : -0.11));
			b.translate(Math.sin(a) * r, 0, Math.cos(a) * r);
			parts.push(b.toNonIndexed());
		}
	}
	const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
	parts.forEach((g) => g.dispose());
	merged.computeVertexNormals();
	return merged;
})();

/** Fender flare: a flattened arch band over a wheel, extruded across the car */
const flareGeo = (() => {
	const shape = new THREE.Shape();
	const inner = WHEEL_R + 0.07;
	const outer = WHEEL_R + 0.19;
	const from = 0.12;
	const to = Math.PI - 0.12;
	const steps = 8;
	for (let i = 0; i <= steps; i++) {
		const a = from + ((to - from) * i) / steps;
		const fn = i === 0 ? "moveTo" : "lineTo";
		shape[fn](Math.cos(a) * outer, Math.sin(a) * outer * 0.78);
	}
	for (let i = steps; i >= 0; i--) {
		const a = from + ((to - from) * i) / steps;
		shape.lineTo(Math.cos(a) * inner, Math.sin(a) * inner * 0.78);
	}
	const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: false });
	// Shape x → along the car (z), extruded across it (x), centred on the wheel
	geo.translate(0, 0, -0.17);
	geo.rotateY(Math.PI / 2);
	return geo;
})();

const IDLE: Record<Control, boolean> = { forward: false, backward: false, leftward: false, rightward: false, jump: false, run: false };

const Wheel: React.FC = () => (
	<group rotation={[0, 0, Math.PI / 2]}>
		<mesh geometry={tireGeo} material={tireMat} />
		{/* Deep-dish rim with a cyan ring: the one AI touch on the wheels */}
		<mesh material={steelMat}>
			<cylinderGeometry args={[WHEEL_R * 0.52, WHEEL_R * 0.52, TIRE_W + 0.02, 6]} />
		</mesh>
		<mesh material={trimMat}>
			<cylinderGeometry args={[WHEEL_R * 0.2, WHEEL_R * 0.2, TIRE_W + 0.05, 6]} />
		</mesh>
		{[-1, 1].map((s) => (
			<mesh key={s} position={[0, s * (TIRE_W / 2 + 0.012), 0]} rotation={[Math.PI / 2, 0, 0]} material={accentMat}>
				<torusGeometry args={[WHEEL_R * 0.56, 0.018, 4, 18]} />
			</mesh>
		))}
	</group>
);

/** Rounded box shorthand */
const Box: React.FC<{ args: [number, number, number]; position: [number, number, number]; material: THREE.Material; radius?: number; rotation?: [number, number, number] }> = ({
	args,
	position,
	material,
	radius,
	rotation,
}) =>
	radius ? (
		<RoundedBox args={args} radius={radius} smoothness={2} position={position} rotation={rotation} material={material} />
	) : (
		<mesh position={position} rotation={rotation} material={material}>
			<boxGeometry args={args} />
		</mesh>
	);

/*
 * A chunky little off-roader: boxy tub, raised hood with a scoop, short cab,
 * wide fender flares over big tread tyres, a roll bar carrying a row of
 * amber lamps, and a wide light strip in the bumper.
 */
const RoverBody: React.FC = () => (
	<group>
		{/* Tub and underbody */}
		<Box args={[1.6, 0.44, 2.72]} position={[0, -0.02, 0]} radius={0.08} material={paintMat} />
		<Box args={[1.38, 0.12, 2.5]} position={[0, -0.28, 0]} material={trimMat} />
		{/* Rocker panels between the wheels */}
		{[-1, 1].map((s) => (
			<Box key={`r${s}`} args={[0.1, 0.12, 0.9]} position={[s * 0.82, -0.16, 0]} material={trimMat} />
		))}

		{/* Hood, raised a touch, with a scoop and vents */}
		<Box args={[1.48, 0.2, 1.08]} position={[0, 0.26, 0.76]} radius={0.06} material={paintMat} />
		<Box args={[0.56, 0.1, 0.5]} position={[0, 0.39, 0.72]} radius={0.03} material={trimMat} />
		{[-1, 0, 1].map((i) => (
			<Box key={`v${i}`} args={[0.42, 0.012, 0.04]} position={[0, 0.445, 0.6 + i * 0.1 + 0.1]} material={steelMat} />
		))}
		{[-1, 1].map((s) => (
			<Box key={`hv${s}`} args={[0.26, 0.02, 0.32]} position={[s * 0.52, 0.365, 0.82]} material={trimMat} />
		))}

		{/* Cab: glass all round, a dark roof */}
		<Box args={[1.42, 0.62, 1.22]} position={[0, 0.51, -0.36]} radius={0.07} material={paintMat} />
		<mesh position={[0, 0.6, 0.27]} rotation={[-0.3, 0, 0]} material={glassMat}>
			<planeGeometry args={[1.22, 0.4]} />
		</mesh>
		<mesh position={[0, 0.62, -0.972]} rotation={[0, Math.PI, 0]} material={glassMat}>
			<planeGeometry args={[1.18, 0.32]} />
		</mesh>
		{[-1, 1].map((s) => (
			<mesh key={`w${s}`} position={[s * 0.712, 0.62, -0.38]} rotation={[0, (s * Math.PI) / 2, 0]} material={glassMat}>
				<planeGeometry args={[0.98, 0.32]} />
			</mesh>
		))}
		{/* Painted roof with two dark rails */}
		<Box args={[1.46, 0.07, 1.28]} position={[0, 0.84, -0.38]} radius={0.03} material={paintMat} />
		{[-1, 1].map((s) => (
			<Box key={`rr${s}`} args={[0.05, 0.05, 1.1]} position={[s * 0.6, 0.9, -0.42]} material={trimMat} />
		))}

		{/* Roll bar over the windscreen, carrying five amber lamps */}
		{[-1, 1].map((s) => (
			<Box key={`p${s}`} args={[0.07, 0.2, 0.07]} position={[s * 0.62, 0.95, 0.12]} material={trimMat} />
		))}
		<Box args={[1.38, 0.1, 0.12]} position={[0, 1.06, 0.12]} radius={0.03} material={trimMat} />
		{[-2, -1, 0, 1, 2].map((i) => (
			<Box key={`l${i}`} args={[0.17, 0.075, 0.02]} position={[i * 0.25, 1.06, 0.185]} material={lampMat} />
		))}

		{/* Mirrors */}
		{[-1, 1].map((s) => (
			<Box key={`m${s}`} args={[0.06, 0.1, 0.14]} position={[s * 0.8, 0.56, 0.18]} material={trimMat} />
		))}

		{/* Fender flares over the wheels */}
		{WHEELS.map(({ pos }, i) => (
			<mesh key={`f${i}`} geometry={flareGeo} material={trimMat} position={[pos[0] * 0.98, WHEEL_REST_Y, pos[2]]} />
		))}

		{/* Front: grille, headlights, bumper with a wide light strip, skid plate */}
		<Box args={[1.0, 0.26, 0.02]} position={[0, 0.06, 1.365]} material={trimMat} />
		{[-1, 0, 1].map((i) => (
			<Box key={`g${i}`} args={[0.9, 0.025, 0.03]} position={[0, 0.06 + i * 0.07, 1.375]} material={steelMat} />
		))}
		{[-1, 1].map((s) => (
			<Box key={`h${s}`} args={[0.2, 0.14, 0.03]} position={[s * 0.64, 0.08, 1.37]} material={headMat} />
		))}
		<Box args={[1.78, 0.22, 0.24]} position={[0, -0.16, 1.44]} radius={0.04} material={trimMat} />
		<Box args={[1.3, 0.06, 0.02]} position={[0, -0.16, 1.565]} material={lampMat} />
		<Box args={[1.1, 0.05, 0.4]} position={[0, -0.3, 1.36]} rotation={[0.35, 0, 0]} material={steelMat} />

		{/* Rear: bumper, tail lamps, spare wheel */}
		<Box args={[1.7, 0.2, 0.2]} position={[0, -0.16, -1.42]} radius={0.04} material={trimMat} />
		{[-1, 1].map((s) => (
			<Box key={`t${s}`} args={[0.22, 0.1, 0.02]} position={[s * 0.6, 0.1, -1.366]} material={tailMat} />
		))}
		<group position={[0, 0.2, -1.52]} rotation={[Math.PI / 2, 0, 0]} scale={0.8}>
			<mesh geometry={tireGeo} material={tireMat} />
			<mesh material={steelMat}>
				<cylinderGeometry args={[WHEEL_R * 0.52, WHEEL_R * 0.52, TIRE_W + 0.02, 6]} />
			</mesh>
		</group>

		{/* Antenna with a cyan tip */}
		<mesh position={[-0.62, 1.17, -0.9]} material={trimMat}>
			<cylinderGeometry args={[0.012, 0.016, 0.6, 5]} />
		</mesh>
		<mesh position={[-0.62, 1.49, -0.9]} material={accentMat}>
			<sphereGeometry args={[0.04, 8, 6]} />
		</mesh>
	</group>
);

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

		// Outside the valley (or off a side trail): drop the outward speed and steer it back in
		const p0 = car.currPos;
		const off = p0.x - pathX(p0.z);
		let outX = Math.abs(off) - LEASH;
		let dirX = -Math.sign(off);
		let dirZ = 0;
		if (clearingDistance(p0.x, p0.z) < TRAIL_LEASH) {
			outX = 0;
		} else {
			// The side trails (and their clearings) are part of the valley too: pull towards whichever is nearer
			const hit = nearestTrail(p0.x, p0.z, Math.max(0, outX) + TRAIL_LEASH);
			if (hit && hit.d - TRAIL_LEASH < outX) {
				outX = hit.d - TRAIL_LEASH;
				dirX = (hit.px - p0.x) / (hit.d || 1);
				dirZ = (hit.pz - p0.z) / (hit.d || 1);
			}
		}
		const outZ = p0.z > LEASH_SOUTH ? p0.z - LEASH_SOUTH : p0.z < LEASH_NORTH ? p0.z - LEASH_NORTH : 0;
		if (outX > 0 || outZ !== 0) {
			const v = car.body.linvel();
			let vx = v.x;
			let vz = v.z;
			if (outX > 0) {
				// At least this much speed back in, along the pull direction
				const need = outX * LEASH_PULL - (vx * dirX + vz * dirZ);
				if (need > 0) {
					vx += dirX * need;
					vz += dirZ * need;
				}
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
			// Soaks up the rocking the terrain's facets start; steering still turns it freely
			angularDamping={1.2}
			carConfig={{ engineHorsepower: 10, gearRatios: [14], maxSteerAngle: Math.PI / 5 }}>
			<CuboidCollider args={[HALF.w, HALF.h, HALF.l]} massProperties={MASS_PROPS} />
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
