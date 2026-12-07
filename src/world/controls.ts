import type { KeyboardControlsEntry } from "@react-three/drei";

export type Control = "forward" | "backward" | "leftward" | "rightward" | "jump" | "run";

export const KEYBOARD_MAP: KeyboardControlsEntry<Control>[] = [
	{ name: "forward", keys: ["ArrowUp", "KeyW"] },
	{ name: "backward", keys: ["ArrowDown", "KeyS"] },
	{ name: "leftward", keys: ["ArrowLeft", "KeyA"] },
	{ name: "rightward", keys: ["ArrowRight", "KeyD"] },
	{ name: "jump", keys: ["Space"] },
	{ name: "run", keys: ["ShiftLeft", "ShiftRight"] },
];

/** Ids shared by the touch UI and the input bridge */
export const JOYSTICK_ID = "default";
export const JUMP_BUTTON_ID = "jump";
/** Touch button that brings the drone down (the jump button lifts it) */
export const DOWN_BUTTON_ID = "down";
