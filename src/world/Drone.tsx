import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import { useButtonStore, useJoystickStore } from "ecctrl/input";
import { DOWN_BUTTON_ID, JOYSTICK_ID, JUMP_BUTTON_ID, type Control } from "./controls";
import type { Followable } from "./CameraRig";
import { DroneBody, spinRotors } from "./props/droneModel";
import { WORLD_SIZE } from "./lib/terrain";
import { isPaused, useWorld } from "./state";

/*
 * The drone: the third explorer, earned by finding every data fragment.
 * It flies over everything, so it has no physics body: a small hand-rolled
 * controller eases it towards where the keys point (relative to the camera)
 * and holds an altitude the visitor raises and lowers, never closer to the
 * ground (or a rooftop) than a little clearance.
 */

/** Same shape as the other explorers' handles, so the camera, the grass and the dev teleport work on it */
export interface DroneHandle extends Followable {
	body: {
		setTranslation: (v: { x: number; y: number; z: number }, wake: boolean) => void;
		setLinvel: (v: { x: number; y: number; z: number }, wake: boolean) => void;
	};
}

/** Top cruise speed (m/s) and how quickly it gets there */
const SPEED = 17;
const ACCEL = 2.2;
/** Climb / descent rate (m/s) */
const CLIMB = 9;
/** Height above the ground it never goes under, and the most it can rise above it */
const MIN_CLEAR = 1.6;
const MAX_CLEAR = 70;
/** Looks this far ahead (s) for rising ground, so it lifts before a slope instead of into it */
const LOOK_AHEAD = 0.5;
/** Stays inside the mountains that ring the world */
const BOUND = WORLD_SIZE / 2 - 30;
/** Tilt per m/s of speed, and the most it leans */
const TILT = 0.022;
const MAX_TILT = 0.38;
/** The model is drawn about 1.3 m across; scaled up so it reads at follow-camera distance */
const SCALE = 1.4;

const IDLE: Record<Control, boolean> = { forward: false, backward: false, leftward: false, rightward: false, jump: false, run: false };

export interface Roof {
	x: number;
	z: number;
	r: number;
	top: number;
}

interface DroneProps {
	handle: React.RefObject<DroneHandle | null>;
	position: [number, number, number];
	/** Heading (rotation about y) to start with */
	yaw: number;
	/** Ground height under a point (the rendered terrain) */
	surface: (x: number, z: number) => number;
	/** Solids it lifts over or settles on: a circle and the lowest it may fly there (a roof plus clearance, a pad to land on) */
	roofs: Roof[];
}

const Drone: React.FC<DroneProps> = ({ handle, position, yaw, surface, roofs }) => {
	const [, getKeys] = useKeyboardControls<Control>();
	const root = useRef<THREE.Group>(null);
	const heading = useRef<THREE.Group>(null);
	const tilt = useRef<THREE.Group>(null);
	const rotors = useRef<(THREE.Object3D | null)[]>([]);

	const st = useMemo(
		() => ({
			pos: new THREE.Vector3(position[0], position[1], position[2]),
			vel: new THREE.Vector3(),
			/** Altitude it holds (world y) */
			hold: position[1] + 1.5,
			yaw,
			pitch: 0,
			roll: 0,
			spin: 0,
			fwd: new THREE.Vector3(),
		}),
		// Placed once; the explorer swap remounts it
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[],
	);

	/** Lowest it may fly at a point: the ground, or a roof under it */
	const floorAt = (x: number, z: number) => {
		const ground = surface(x, z);
		// Over a solid its own floor rules (a pad lets it settle lower than the usual clearance)
		let solid = -Infinity;
		for (const r of roofs) {
			const dx = x - r.x;
			const dz = z - r.z;
			if (dx * dx + dz * dz < r.r * r.r) solid = Math.max(solid, r.top);
		}
		return solid > -Infinity ? Math.max(solid, ground + 0.5) : ground + MIN_CLEAR;
	};

	useEffect(() => {
		handle.current = {
			currPos: st.pos,
			body: {
				setTranslation: (v) => {
					st.pos.set(v.x, Math.max(v.y, floorAt(v.x, v.z)), v.z);
					st.hold = st.pos.y;
				},
				setLinvel: (v) => {
					st.vel.set(v.x, v.y, v.z);
				},
			},
		};
		return () => {
			handle.current = null;
		};
		// floorAt only reads props that don't change while flying
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [handle, st]);

	useFrame(({ camera }, delta) => {
		const dt = Math.min(delta, 0.05);
		if (dt <= 0) return;
		const paused = isPaused(useWorld.getState());
		const keys = paused ? IDLE : getKeys();
		const stick = paused ? undefined : useJoystickStore.getState().joysticks[JOYSTICK_ID];
		const buttons = useButtonStore.getState().buttons;

		// Where the keys point, turned to the camera's heading
		let ix = (keys.rightward ? 1 : 0) - (keys.leftward ? 1 : 0);
		let iz = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0);
		if (stick?.active) {
			ix = stick.x;
			iz = stick.y;
		}
		const len = Math.hypot(ix, iz);
		if (len > 1) {
			ix /= len;
			iz /= len;
		}
		camera.getWorldDirection(st.fwd);
		st.fwd.y = 0;
		if (st.fwd.lengthSq() < 1e-6) st.fwd.set(0, 0, -1);
		st.fwd.normalize();
		const wantX = (st.fwd.x * iz - st.fwd.z * ix) * SPEED;
		const wantZ = (st.fwd.z * iz + st.fwd.x * ix) * SPEED;
		const k = 1 - Math.exp(-dt * ACCEL);
		st.vel.x += (wantX - st.vel.x) * k;
		st.vel.z += (wantZ - st.vel.z) * k;

		// Altitude: Space / the jump button up, Shift / the down button down
		const up = !paused && (keys.jump || !!buttons[JUMP_BUTTON_ID]);
		const down = !paused && (keys.run || !!buttons[DOWN_BUTTON_ID]);
		st.hold += ((up ? 1 : 0) - (down ? 1 : 0)) * CLIMB * dt;

		// Move, inside the world
		const p = st.pos;
		p.x += st.vel.x * dt;
		p.z += st.vel.z * dt;
		if (Math.abs(p.x) > BOUND) {
			p.x = Math.sign(p.x) * BOUND;
			st.vel.x = 0;
		}
		if (Math.abs(p.z) > BOUND) {
			p.z = Math.sign(p.z) * BOUND;
			st.vel.z = 0;
		}

		// Never under the clearance (here or just ahead), never too far above the ground
		const floor = Math.max(floorAt(p.x, p.z), floorAt(p.x + st.vel.x * LOOK_AHEAD, p.z + st.vel.z * LOOK_AHEAD));
		st.hold = Math.min(Math.max(st.hold, floor), surface(p.x, p.z) + MAX_CLEAR);
		const vy = THREE.MathUtils.clamp((st.hold - p.y) * 3, -CLIMB * 1.4, CLIMB * 1.6);
		st.vel.y = vy;
		p.y = Math.max(p.y + vy * dt, floor - 0.4);

		// Face where it flies, lean into the motion, bob a little when hovering
		const speed = Math.hypot(st.vel.x, st.vel.z);
		if (speed > 1.2) {
			const target = Math.atan2(st.vel.x, st.vel.z);
			let d = target - st.yaw;
			d = Math.atan2(Math.sin(d), Math.cos(d));
			st.yaw += d * (1 - Math.exp(-dt * 4));
		}
		const sy = Math.sin(st.yaw);
		const cy = Math.cos(st.yaw);
		const forward = st.vel.x * sy + st.vel.z * cy;
		const side = st.vel.x * cy - st.vel.z * sy;
		const lean = 1 - Math.exp(-dt * 5);
		st.pitch += (THREE.MathUtils.clamp(forward * TILT, -MAX_TILT, MAX_TILT) - st.pitch) * lean;
		st.roll += (THREE.MathUtils.clamp(-side * TILT, -MAX_TILT, MAX_TILT) - st.roll) * lean;

		const t = performance.now() / 1000;
		const bob = Math.sin(t * 2.1) * 0.05 * (1 - Math.min(1, speed / 6));
		root.current?.position.set(p.x, p.y + bob, p.z);
		heading.current?.rotation.set(0, st.yaw, 0);
		tilt.current?.rotation.set(st.pitch, 0, st.roll + Math.sin(t * 1.3) * 0.02);

		// Rotors spin faster while climbing or cruising
		st.spin += dt * (38 + speed * 1.2 + Math.max(0, vy) * 2);
		spinRotors(rotors.current, st.spin);
	});

	return (
		<group ref={root} position={position}>
			<group ref={heading} rotation={[0, yaw, 0]}>
				<group ref={tilt} scale={SCALE}>
					<DroneBody rotors={rotors} castShadow />
				</group>
			</group>
		</group>
	);
};

export default Drone;
