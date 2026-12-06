import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import { Ecctrl, type EcctrlHandle } from "ecctrl";
import { useButtonStore, useJoystickStore } from "ecctrl/input";
import Robot from "./Robot";
import { JOYSTICK_ID, JUMP_BUTTON_ID, type Control } from "./controls";
import { SPAWN, heightAt } from "./lib/terrain";
import { isPaused, useWorld } from "./state";

/* Body sized for a ~2 m explorer in a world of 30–90 m peaks */
const CAPSULE_RADIUS = 0.45;
const CAPSULE_HALF_HEIGHT = 0.5;
const FLOAT_HEIGHT = 0.25;
/** Feet, relative to the body centre */
const FEET_Y = -(CAPSULE_HALF_HEIGHT + CAPSULE_RADIUS + FLOAT_HEIGHT);

const MAX_WALK = 6;
const MAX_RUN = 12;

export const SPAWN_POSITION: [number, number, number] = [SPAWN.x, heightAt(SPAWN.x, SPAWN.z) + 3, SPAWN.z];
/** Below this the explorer fell out of the world */
const KILL_Y = -40;

const IDLE: Record<Control, boolean> = { forward: false, backward: false, leftward: false, rightward: false, jump: false, run: false };

interface PlayerProps {
	handle: React.RefObject<EcctrlHandle | null>;
	/** Where it appears (spawn, or wherever the rover was parked) */
	position?: [number, number, number];
}

/*
 * ecctrl 2 doesn't read devices itself: every frame this bridges the
 * keyboard (drei KeyboardControls) and the touch joystick / jump button
 * into setMovement().
 */
const Player: React.FC<PlayerProps> = ({ handle, position = SPAWN_POSITION }) => {
	const [, getKeys] = useKeyboardControls<Control>();
	const speed = useRef(0);

	useFrame((_, delta) => {
		const ctrl = handle.current;
		if (!ctrl) return;

		// Reading a terminal: stand still
		const paused = isPaused(useWorld.getState());
		const keys = paused ? IDLE : getKeys();
		const stick = paused ? undefined : useJoystickStore.getState().joysticks[JOYSTICK_ID];
		const jumpButton = useButtonStore.getState().buttons[JUMP_BUTTON_ID];

		ctrl.setMovement({
			forward: keys.forward,
			backward: keys.backward,
			leftward: keys.leftward,
			rightward: keys.rightward,
			run: keys.run,
			jump: keys.jump || !!jumpButton,
			joystick: stick?.active ? { x: stick.x, y: stick.y } : { x: 0, y: 0 },
		});

		// Fell through or off the world: back to camp
		if (ctrl.currPos.y < KILL_Y) {
			ctrl.body.setTranslation({ x: SPAWN_POSITION[0], y: SPAWN_POSITION[1], z: SPAWN_POSITION[2] }, true);
			ctrl.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
		}

		// Smoothed 0..1 speed for the robot's idle/run motion
		const target = Math.min(1, ctrl.moveSpeed / MAX_RUN);
		speed.current += (target - speed.current) * Math.min(1, delta * 6);
	});

	return (
		<Ecctrl
			ref={handle}
			position={position}
			capsuleRadius={CAPSULE_RADIUS}
			capsuleHalfHeight={CAPSULE_HALF_HEIGHT}
			floatHeight={FLOAT_HEIGHT}
			maxWalkVel={MAX_WALK}
			maxRunVel={MAX_RUN}
			enableToggleRun={false}
			jumpVel={6.5}
			// Only yaw: the bigger body would otherwise tip over when it runs into slopes
			enabledRotations={[false, true, false]}
			// Valley walls stay walls: no climbing out of the path
			slopeMaxAngle={0.72}>
			<Robot bottom={FEET_Y} speed={speed} />
		</Ecctrl>
	);
};

export default Player;
