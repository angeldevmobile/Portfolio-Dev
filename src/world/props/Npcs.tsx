import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { Gear, Npc } from "../layout";
import type { Followable } from "../CameraRig";
import { PALETTE } from "../palette";
import { useWorld } from "../state";
import { LAKE, inLake, onPier } from "../lib/lake";
import { chatter, greet } from "../audio/sound";
import { DroneBody, spinRotors } from "./droneModel";

/*
 * The robots who live here: little service bots (smaller than the explorer)
 * and drones. They are only visual, with no physics, so they never shove the
 * player around. Each one animates only while the camera is near; further
 * away it is hidden.
 */
const darkMat = new THREE.MeshStandardMaterial({ color: "#1f2740", flatShading: true, roughness: 0.7 });
const screenMat = new THREE.MeshStandardMaterial({ color: "#05070f", roughness: 0.2, metalness: 0.6 });
const eyeMat = new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false });
const warmMat = new THREE.MeshBasicMaterial({ color: "#ffd9a0", toneMapped: false });
const hatMat = new THREE.MeshStandardMaterial({ color: "#f5b942", flatShading: true, roughness: 0.5 });
const crateMat = new THREE.MeshStandardMaterial({ color: "#2b3656", flatShading: true, roughness: 0.6 });

const useShell = (tint: string) =>
	useMemo(() => new THREE.MeshStandardMaterial({ color: tint, flatShading: true, roughness: 0.5, metalness: 0.2 }), [tint]);

export interface BotRefs {
	root: React.RefObject<THREE.Group | null>;
	armL: React.RefObject<THREE.Group | null>;
	armR: React.RefObject<THREE.Group | null>;
	eyes: React.RefObject<THREE.Group | null>;
}

/** Compact bot body; animation is driven by the parent through refs */
export const BotBody: React.FC<{ tint: string; refs: BotRefs; children?: React.ReactNode }> = ({ tint, refs, children }) => {
	const shell = useShell(tint);
	return (
		<group ref={refs.root}>
			{/* Accessories ride along with the body's bob and nods */}
			{children}
			<mesh position={[0, 0.16, 0]} material={darkMat}>
				<cylinderGeometry args={[0.2, 0.26, 0.2, 8]} />
			</mesh>
			<mesh position={[0, 0.55, 0]} material={shell}>
				<capsuleGeometry args={[0.24, 0.3, 4, 8]} />
			</mesh>
			{[
				{ side: -1, ref: refs.armL },
				{ side: 1, ref: refs.armR },
			].map(({ side, ref }) => (
				<group key={side} ref={ref} position={[side * 0.3, 0.7, 0]}>
					<mesh position={[0, -0.16, 0]} material={darkMat}>
						<capsuleGeometry args={[0.055, 0.22, 4, 6]} />
					</mesh>
				</group>
			))}
			<group position={[0, 1.02, 0]}>
				<mesh material={shell}>
					<boxGeometry args={[0.46, 0.34, 0.38]} />
				</mesh>
				<mesh position={[0, 0, 0.191]} material={screenMat}>
					<planeGeometry args={[0.36, 0.22]} />
				</mesh>
				<group ref={refs.eyes} position={[0, 0.005, 0.196]}>
					{[-1, 1].map((s) => (
						<mesh key={s} position={[s * 0.08, 0, 0]} material={eyeMat}>
							<circleGeometry args={[0.035, 10]} />
						</mesh>
					))}
				</group>
				<mesh position={[0, 0.27, 0]} material={darkMat}>
					<cylinderGeometry args={[0.012, 0.012, 0.2, 5]} />
				</mesh>
				<mesh position={[0, 0.38, 0]} material={eyeMat}>
					<sphereGeometry args={[0.035, 8, 6]} />
				</mesh>
			</group>
		</group>
	);
};

export const useBotRefs = (): BotRefs => ({
	root: useRef<THREE.Group>(null),
	armL: useRef<THREE.Group>(null),
	armR: useRef<THREE.Group>(null),
	eyes: useRef<THREE.Group>(null),
});

export const blink = (eyes: THREE.Group | null, t: number, seed: number) => {
	if (!eyes) return;
	const phase = (t + seed * 1.7) % 4;
	eyes.scale.y = phase < 0.12 ? 0.1 : 1;
};

/** Hard hats, backpacks, lanterns, visors and extra antennas, for variety */
const Accessories: React.FC<{ gear?: Gear[] }> = ({ gear }) => {
	if (!gear?.length) return null;
	const has = (g: Gear) => gear.includes(g);
	return (
		<>
			{has("helmet") && (
				<group position={[0, 1.18, 0]}>
					<mesh material={hatMat}>
						<sphereGeometry args={[0.27, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
					</mesh>
					<mesh position={[0, 0.005, 0.04]} material={hatMat}>
						<cylinderGeometry args={[0.33, 0.33, 0.03, 12]} />
					</mesh>
				</group>
			)}
			{has("pack") && (
				<group position={[0, 0.62, -0.3]}>
					<mesh material={darkMat}>
						<boxGeometry args={[0.34, 0.38, 0.18]} />
					</mesh>
					<mesh position={[0, 0.1, -0.095]} rotation={[0, Math.PI, 0]} material={eyeMat}>
						<planeGeometry args={[0.2, 0.04]} />
					</mesh>
				</group>
			)}
			{has("lantern") && (
				<group position={[-0.38, 0.4, 0.08]}>
					<mesh position={[0, 0.1, 0]} material={darkMat}>
						<cylinderGeometry args={[0.01, 0.01, 0.14, 4]} />
					</mesh>
					<mesh material={warmMat}>
						<sphereGeometry args={[0.065, 8, 6]} />
					</mesh>
				</group>
			)}
			{has("visor") && (
				<mesh position={[0, 1.12, 0.2]} material={eyeMat}>
					<boxGeometry args={[0.44, 0.035, 0.02]} />
				</mesh>
			)}
			{has("antenna") &&
				[-1, 1].map((s) => (
					<group key={s} position={[s * 0.17, 1.19, 0]} rotation={[0, 0, -s * 0.35]}>
						<mesh position={[0, 0.16, 0]} material={darkMat}>
							<cylinderGeometry args={[0.01, 0.01, 0.32, 4]} />
						</mesh>
						<mesh position={[0, 0.33, 0]} material={warmMat}>
							<sphereGeometry args={[0.028, 6, 5]} />
						</mesh>
					</group>
				))}
		</>
	);
};

type Surface = (x: number, z: number) => number;
type Follow = React.RefObject<Followable | null>;
interface Props {
	npc: Npc;
	surface: Surface;
	follow: Follow;
}

/* ---------- Shared helpers ---------- */

/** Further than this from the camera, a bot is hidden and stops animating */
const CULL = 95;
const near = (g: THREE.Object3D, camera: THREE.Camera) => {
	const dx = g.position.x - camera.position.x;
	const dz = g.position.z - camera.position.z;
	g.visible = dx * dx + dz * dz < CULL * CULL;
	return g.visible;
};

/** Turns g towards a yaw, frame-rate independent */
const turn = (g: THREE.Object3D, target: number, rate: number, dt: number) => {
	const d = Math.atan2(Math.sin(target - g.rotation.y), Math.cos(target - g.rotation.y));
	g.rotation.y += d * (1 - Math.exp(-rate * dt));
};

const ease = (k: number) => k * k * (3 - 2 * k);

type Pt = { x: number; z: number };
interface Route {
	pts: Pt[];
	cum: number[];
	length: number;
}
const makeRoute = (pts: Pt[]): Route => {
	const cum = [0];
	for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
	return { pts, cum, length: cum[cum.length - 1] };
};
const sample = { x: 0, z: 0, tx: 0, tz: 1 };
/** Point and unit tangent at distance s along the route (written into `sample`) */
const along = (r: Route, s: number) => {
	const { pts, cum } = r;
	if (pts.length < 2) {
		sample.x = pts[0].x;
		sample.z = pts[0].z;
		return sample;
	}
	let i = 1;
	while (i < pts.length - 1 && cum[i] < s) i++;
	const a = pts[i - 1];
	const b = pts[i];
	const seg = cum[i] - cum[i - 1] || 1;
	const k = THREE.MathUtils.clamp((s - cum[i - 1]) / seg, 0, 1);
	sample.x = a.x + (b.x - a.x) * k;
	sample.z = a.z + (b.z - a.z) * k;
	sample.tx = (b.x - a.x) / seg;
	sample.tz = (b.z - a.z) / seg;
	return sample;
};

const walkState = { s: 0, dir: 1, moving: true };
/** There and back along a length, pausing at both ends */
const pingPong = (length: number, t: number, speed: number, pause: number) => {
	const walk = length / speed;
	const cycle = (walk + pause) * 2;
	const u = ((t % cycle) + cycle) % cycle;
	if (u < walk) Object.assign(walkState, { s: u * speed, dir: 1, moving: true });
	else if (u < walk + pause) Object.assign(walkState, { s: length, dir: 1, moving: false });
	else if (u < walk * 2 + pause) Object.assign(walkState, { s: length - (u - walk - pause) * speed, dir: -1, moving: true });
	else Object.assign(walkState, { s: 0, dir: -1, moving: false });
	return walkState;
};

/** Walking arms and bob; still arms when standing */
const stride = (refs: BotRefs, t: number, moving: boolean) => {
	const swing = moving ? Math.sin(t * 8) : 0;
	if (refs.armL.current) refs.armL.current.rotation.set(swing * 0.6, 0, 0);
	if (refs.armR.current) refs.armR.current.rotation.set(-swing * 0.6, 0, 0);
	if (refs.root.current) refs.root.current.position.y = moving ? Math.abs(swing) * 0.05 : 0;
};

const wave = (refs: BotRefs, t: number) => {
	if (refs.armR.current) refs.armR.current.rotation.set(0, 0, 2.4 + Math.sin(t * 9) * 0.45);
};

/* ---------- Kinds ---------- */

/** Stands by the path and waves at whoever arrives */
const Waver: React.FC<Props> = ({ npc, surface, follow }) => {
	const refs = useBotRefs();
	const group = useRef<THREE.Group>(null);
	const y = surface(npc.a.x, npc.a.z);
	const greeted = useRef(false);
	useFrame(({ clock, camera }) => {
		if (!group.current || !near(group.current, camera)) return;
		const t = clock.elapsedTime;
		// Says hello as the explorer arrives (again only after they've walked off)
		const p = follow.current?.currPos;
		const d = p ? Math.hypot(p.x - npc.a.x, p.z - npc.a.z) : 1e4;
		if (d < 7 && !greeted.current) {
			greeted.current = true;
			greet(npc.seed, d);
		} else if (d > 14) greeted.current = false;
		// Waves in bursts
		const waving = Math.sin(t * 0.8 + npc.seed) > -0.2;
		if (refs.armR.current) refs.armR.current.rotation.z = waving ? 2.4 + Math.sin(t * 9) * 0.45 : 0.15;
		if (refs.root.current) refs.root.current.position.y = Math.sin(t * 2) * 0.02;
		blink(refs.eyes.current, t, npc.seed);
	});
	return (
		<group ref={group} position={[npc.a.x, y, npc.a.z]} rotation={[0, npc.face ?? Math.PI * 0.85, 0]} scale={npc.scale ?? 1}>
			<BotBody tint={npc.tint} refs={refs}>
				<Accessories gear={npc.gear} />
			</BotBody>
		</group>
	);
};

const REACT = 3.6;
const SPEED = 1.3;
const PAUSE = 2.5;
const ASIDE = 1.5;

/*
 * Walks back and forth along a route (two points on the path, or a stretch of
 * a trail), pausing at each end. When the explorer comes close it steps to
 * the side, turns round and waves, then carries on.
 */
const Walker: React.FC<Props> = ({ npc, surface, follow }) => {
	const refs = useBotRefs();
	const group = useRef<THREE.Group>(null);
	const route = useMemo(() => makeRoute(npc.route ?? [npc.a, npc.b ?? npc.a]), [npc]);
	const st = useRef({ t: npc.seed * 5, aside: 0, side: 1, hold: 0, px: 1, pz: 0 }).current;

	useFrame(({ clock, camera }, delta) => {
		const g = group.current;
		if (!g || !near(g, camera)) return;
		const dt = Math.min(delta, 0.1);
		const time = clock.elapsedTime;
		const p = follow.current?.currPos;
		const dx = p ? p.x - g.position.x : 1e4;
		const dz = p ? p.z - g.position.z : 1e4;
		// Once reacting, it waits until the explorer is well clear (stepping aside takes it out of REACT)
		const range = st.hold > 0 ? REACT + ASIDE + 1.5 : REACT;
		const close = dx * dx + dz * dz < range * range;

		// On first notice, pick the side away from the explorer
		if (close && st.hold <= 0) {
			st.side = dx * st.px + dz * st.pz > 0 ? -1 : 1;
			greet(npc.seed, Math.hypot(dx, dz));
		}
		st.hold = close ? 1.6 : st.hold - dt;
		const reacting = st.hold > 0;
		st.aside = THREE.MathUtils.damp(st.aside, reacting ? 1 : 0, 4, dt);
		if (!reacting && st.aside < 0.08) st.t += dt;

		const { s, dir, moving } = pingPong(route.length, st.t, SPEED, PAUSE);
		const at = along(route, s);
		// Perpendicular to the route, to the walker's right
		st.px = at.tz;
		st.pz = -at.tx;
		const off = st.side * ASIDE * ease(st.aside);
		const x = at.x + st.px * off;
		const z = at.z + st.pz * off;
		g.position.set(x, surface(x, z), z);

		const walking = moving && !reacting && st.aside < 0.08;
		if (reacting) turn(g, Math.atan2(dx, dz), 6, dt);
		else if (walking) turn(g, Math.atan2(at.tx * dir, at.tz * dir), 5, dt);

		// Arms swing while it steps aside too
		const stepping = reacting && st.aside < 0.6;
		stride(refs, time, walking || stepping);
		if (reacting && st.aside >= 0.6) wave(refs, time);
		blink(refs.eyes.current, time, npc.seed);
	});

	// Starts at its route's first point: the distance cull needs a real position
	const start = route.pts[0];
	return (
		<group ref={group} position={[start.x, surface(start.x, start.z), start.z]} scale={npc.scale ?? 1}>
			<BotBody tint={npc.tint} refs={refs}>
				<Accessories gear={npc.gear} />
			</BotBody>
		</group>
	);
};

/*
 * Stands at a closed barrier, looking out down the valley. When the explorer
 * comes close it raises a hand: closed. Once the barrier dissolves it walks
 * aside, turns back to the path and waves.
 */
const Guard: React.FC<Props> = ({ npc, surface, follow }) => {
	const refs = useBotRefs();
	const group = useRef<THREE.Group>(null);
	const b = npc.b ?? npc.a;
	const openFace = Math.atan2(npc.a.x - b.x, npc.a.z - b.z);
	const walkFace = Math.atan2(b.x - npc.a.x, b.z - npc.a.z);
	const st = useRef({ open: 0, after: 0 }).current;

	useFrame(({ clock, camera }, delta) => {
		const g = group.current;
		if (!g) return;
		const dt = Math.min(delta, 0.1);
		const unlocked = !!useWorld.getState().unlocked[npc.zoneId ?? ""];
		if (unlocked && st.open < 1) {
			st.open = Math.min(1, st.open + dt / 2.4);
			// Steps aside, then waves the explorer through
			const p = follow.current?.currPos;
			if (st.open === 1 && p) greet(npc.seed, Math.hypot(p.x - b.x, p.z - b.z));
		}
		const k = ease(st.open);
		const x = npc.a.x + (b.x - npc.a.x) * k;
		const z = npc.a.z + (b.z - npc.a.z) * k;
		g.position.set(x, surface(x, z), z);
		if (!near(g, camera)) return;

		const time = clock.elapsedTime;
		const p = follow.current?.currPos;
		const dx = p ? p.x - x : 1e4;
		const dz = p ? p.z - z : 1e4;
		// The barrier opens at 9 m from it, ~11.5 m from the guard: spot the explorer well before
		const d2 = dx * dx + dz * dz;
		const watching = d2 < (unlocked ? 81 : 400);
		const eyes = refs.eyes.current;
		if (eyes) eyes.position.x = 0;

		if (!unlocked) {
			stride(refs, time, false);
			if (watching) {
				turn(g, Math.atan2(dx, dz), 5, dt);
				// Palm out: stop
				if (refs.armR.current) refs.armR.current.rotation.set(-1.45, 0, 0.15);
			} else {
				turn(g, npc.face ?? 0, 3, dt);
				// Scans the valley
				if (eyes) eyes.position.x = Math.sin(time * 0.7 + npc.seed) * 0.03;
			}
		} else if (st.open < 1) {
			turn(g, walkFace, 7, dt);
			stride(refs, time, true);
		} else {
			st.after += dt;
			turn(g, watching ? Math.atan2(dx, dz) : openFace, 4, dt);
			stride(refs, time, false);
			if (st.after < 3.5 || watching) wave(refs, time);
		}
		blink(eyes, time, npc.seed);
	});

	return (
		<group ref={group} rotation={[0, npc.face ?? 0, 0]} scale={npc.scale ?? 1}>
			<BotBody tint={npc.tint} refs={refs}>
				<Accessories gear={npc.gear} />
			</BotBody>
		</group>
	);
};

/*
 * Technician: works at a terminal's console, then fetches a data box from the
 * stack nearby and carries it back.
 */
const WORK = 6;
const PICK = 1.2;
const DROP = 1;
const Tech: React.FC<Props> = ({ npc, surface }) => {
	const refs = useBotRefs();
	const group = useRef<THREE.Group>(null);
	const box = useRef<THREE.Mesh>(null);
	const b = npc.b ?? npc.a;
	const dist = Math.hypot(b.x - npc.a.x, b.z - npc.a.z);
	const walk = dist / 1.2;
	const cycle = WORK + walk + PICK + walk + DROP;
	const toB = Math.atan2(b.x - npc.a.x, b.z - npc.a.z);
	const toA = toB + Math.PI;
	// The stack sits just beyond where the tech stops
	const stack = useMemo(() => {
		const ux = (b.x - npc.a.x) / (dist || 1);
		const uz = (b.z - npc.a.z) / (dist || 1);
		const x = b.x + ux * 0.75;
		const z = b.z + uz * 0.75;
		return { x, z, y: surface(x, z), rot: toB };
	}, [b.x, b.z, npc.a.x, npc.a.z, dist, surface, toB]);

	useFrame(({ clock, camera }, delta) => {
		const g = group.current;
		if (!g || !near(g, camera)) return;
		const dt = Math.min(delta, 0.1);
		const time = clock.elapsedTime;
		const u = (time + npc.seed * 3) % cycle;
		let k = 0;
		let face = npc.face ?? toB;
		let moving = false;
		let carrying = false;
		let crouch = 0;
		const armL = refs.armL.current;
		const armR = refs.armR.current;

		if (u < WORK) {
			// Typing at the console
			k = 0;
		} else if (u < WORK + walk) {
			k = (u - WORK) / walk;
			face = toB;
			moving = true;
		} else if (u < WORK + walk + PICK) {
			k = 1;
			face = toB;
			crouch = Math.sin(((u - WORK - walk) / PICK) * Math.PI);
			carrying = u - WORK - walk > PICK / 2;
		} else if (u < WORK + walk * 2 + PICK) {
			k = 1 - (u - WORK - walk - PICK) / walk;
			face = toA;
			moving = true;
			carrying = true;
		} else {
			k = 0;
			face = npc.face ?? toA;
			crouch = Math.sin(((u - WORK - walk * 2 - PICK) / DROP) * Math.PI);
			carrying = u - WORK - walk * 2 - PICK < DROP / 2;
		}

		const x = npc.a.x + (b.x - npc.a.x) * k;
		const z = npc.a.z + (b.z - npc.a.z) * k;
		g.position.set(x, surface(x, z), z);
		turn(g, face, 6, dt);

		stride(refs, time, moving && !carrying);
		if (u < WORK) {
			if (armR) armR.rotation.set(-1.1 + Math.sin(time * 7) * 0.25, 0, 0);
			if (armL) armL.rotation.set(-0.9 + Math.sin(time * 6 + 1) * 0.2, 0, 0);
		} else if (carrying) {
			armL?.rotation.set(-1.25, 0, -0.2);
			armR?.rotation.set(-1.25, 0, 0.2);
			if (refs.root.current && moving) refs.root.current.position.y = Math.abs(Math.sin(time * 8)) * 0.04;
		}
		if (refs.root.current && crouch > 0) {
			refs.root.current.position.y = -0.12 * crouch;
			refs.root.current.rotation.x = 0.25 * crouch;
		} else if (refs.root.current) refs.root.current.rotation.x = 0;
		if (box.current) box.current.visible = carrying;
		blink(refs.eyes.current, time, npc.seed);
	});

	return (
		<>
			<group ref={group} position={[npc.a.x, surface(npc.a.x, npc.a.z), npc.a.z]} scale={npc.scale ?? 1}>
				<BotBody tint={npc.tint} refs={refs}>
					<Accessories gear={npc.gear} />
					<mesh ref={box} position={[0, 0.6, 0.4]} material={crateMat} visible={false}>
						<boxGeometry args={[0.36, 0.26, 0.28]} />
					</mesh>
				</BotBody>
			</group>
			<group position={[stack.x, stack.y, stack.z]} rotation={[0, stack.rot, 0]}>
				{[
					[-0.21, 0.13, 0, 0.1],
					[0.21, 0.13, 0.02, -0.08],
					[0, 0.39, 0, 0.3],
				].map(([x, y, z, r], i) => (
					<group key={i} position={[x, y, z]} rotation={[0, r, 0]}>
						<mesh material={crateMat}>
							<boxGeometry args={[0.38, 0.26, 0.3]} />
						</mesh>
						<mesh position={[0, 0.06, 0.151]} material={eyeMat}>
							<planeGeometry args={[0.22, 0.03]} />
						</mesh>
					</group>
				))}
			</group>
		</>
	);
};

/*
 * Data fisher on the lake shore: a light rod, a glowing line and a float.
 * Every now and then the float dips, the rod jerks and a data fish leaps out.
 */
const ROD = 2.4;
const ROD_PITCH = 0.62;
const HAND = new THREE.Vector3(0.32, 0.52, 0.22);
const Fisher: React.FC<Props> = ({ npc, surface }) => {
	const refs = useBotRefs();
	const group = useRef<THREE.Group>(null);
	const rod = useRef<THREE.Group>(null);
	const bobber = useRef<THREE.Mesh>(null);
	const fish = useRef<THREE.Mesh>(null);
	const scale = npc.scale ?? 1;
	const y = Math.max(surface(npc.a.x, npc.a.z), LAKE.waterY + 0.08);
	const face = npc.face ?? Math.atan2(LAKE.x - npc.a.x, LAKE.z - npc.a.z);
	const period = 10 + (npc.seed % 4);
	const restZ = HAND.z + Math.cos(ROD_PITCH) * ROD + 0.6;
	const waterLocal = (LAKE.waterY - y) / scale;

	const line = useMemo(() => {
		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(6), 3));
		const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: "#9be7ff", transparent: true, opacity: 0.75, toneMapped: false }));
		l.frustumCulled = false;
		return l;
	}, []);

	useFrame(({ clock, camera }) => {
		const g = group.current;
		if (!g || !near(g, camera)) return;
		const time = clock.elapsedTime;
		const u = (time + npc.seed * 4) % period;
		let pitch = ROD_PITCH + Math.sin(time * 0.9 + npc.seed) * 0.03;
		let dip = Math.sin(time * 2.2 + npc.seed) * 0.02;
		let flying = -1;
		let hop = 0;
		if (u < 0.8) dip = -0.09 * Math.sin((u / 0.8) * Math.PI * 3) - 0.05;
		else if (u < 1.9) {
			const f = (u - 0.8) / 1.1;
			pitch += 0.4 * Math.sin(Math.min(1, f * 2) * Math.PI * 0.5) * (1 - f * 0.6);
			flying = f;
		} else if (u < 2.4) hop = Math.sin(((u - 1.9) / 0.5) * Math.PI);

		if (rod.current) rod.current.rotation.x = Math.PI / 2 - pitch;
		const tipY = HAND.y + Math.sin(pitch) * ROD;
		const tipZ = HAND.z + Math.cos(pitch) * ROD;
		const bob = bobber.current;
		const by = waterLocal + 0.03 + dip;
		if (bob) bob.position.set(HAND.x, by, restZ);
		const pos = line.geometry.attributes.position as THREE.BufferAttribute;
		pos.setXYZ(0, HAND.x, tipY, tipZ);
		pos.setXYZ(1, HAND.x, by + 0.04, restZ);
		pos.needsUpdate = true;

		const f = fish.current;
		if (f) {
			f.visible = flying >= 0;
			if (flying >= 0) {
				// Arcs from the float towards the fisher, then fades into it
				f.position.set(HAND.x * (1 - flying), by + Math.sin(flying * Math.PI) * 1.6 + flying * 0.6, restZ + (0.5 - restZ) * flying);
				f.rotation.set(time * 9, time * 7, 0);
				f.scale.setScalar(1 - flying * 0.7);
			}
		}

		if (refs.armR.current) refs.armR.current.rotation.set(-0.95 - (pitch - ROD_PITCH) * 0.8, 0, 0);
		if (refs.armL.current) refs.armL.current.rotation.set(-0.5, 0, 0.35);
		if (refs.root.current) refs.root.current.position.y = hop * 0.18;
		blink(refs.eyes.current, time, npc.seed);
	});

	return (
		<group ref={group} position={[npc.a.x, y, npc.a.z]} rotation={[0, face, 0]} scale={scale}>
			<BotBody tint={npc.tint} refs={refs}>
				<Accessories gear={npc.gear} />
				<group ref={rod} position={HAND.toArray()} rotation={[Math.PI / 2 - ROD_PITCH, 0, 0]}>
					<mesh position={[0, ROD / 2, 0]} material={darkMat}>
						<cylinderGeometry args={[0.008, 0.018, ROD, 5]} />
					</mesh>
					<mesh position={[0, ROD, 0]} material={eyeMat}>
						<sphereGeometry args={[0.02, 6, 5]} />
					</mesh>
				</group>
			</BotBody>
			<primitive object={line} />
			<mesh ref={bobber} material={eyeMat}>
				<sphereGeometry args={[0.05, 8, 6]} />
			</mesh>
			<mesh ref={fish} material={eyeMat} visible={false}>
				<octahedronGeometry args={[0.11, 0]} />
			</mesh>
		</group>
	);
};

/*
 * Pet mini bot: potters about at home and, when the explorer passes, tags
 * along behind them for a few seconds before trotting back.
 */
const PET_NOTICE = 7;
const PET_FOLLOW = 9;
const Pet: React.FC<Props> = ({ npc, surface, follow }) => {
	const refs = useBotRefs();
	const group = useRef<THREE.Group>(null);
	const st = useRef({ mode: 0 as 0 | 1 | 2, timer: 0, cool: 0, x: npc.a.x, z: npc.a.z }).current;

	useFrame(({ clock, camera }, delta) => {
		const g = group.current;
		if (!g) return;
		const dt = Math.min(delta, 0.1);
		const time = clock.elapsedTime;
		const p = follow.current?.currPos;
		const dpx = p ? p.x - st.x : 1e4;
		const dpz = p ? p.z - st.z : 1e4;
		const dp = Math.hypot(dpx, dpz);
		st.cool -= dt;

		let tx: number;
		let tz: number;
		if (st.mode === 0) {
			// Small loops round home
			tx = npc.a.x + Math.cos(time * 0.35 + npc.seed) * 1.3;
			tz = npc.a.z + Math.sin(time * 0.5 + npc.seed) * 1.3;
			if (dp < PET_NOTICE && st.cool <= 0) {
				[st.mode, st.timer] = [1, PET_FOLLOW];
				greet(npc.seed + 2, dp);
			}
		} else if (st.mode === 1) {
			st.timer -= dt;
			tx = p ? p.x - (dpx / (dp || 1)) * 1.9 : st.x;
			tz = p ? p.z - (dpz / (dp || 1)) * 1.9 : st.z;
			if (st.timer <= 0 || dp > 26) [st.mode, st.cool] = [2, 18];
		} else {
			tx = npc.a.x;
			tz = npc.a.z;
			if (Math.hypot(tx - st.x, tz - st.z) < 0.6) st.mode = 0;
		}
		// Never into the water or onto the pier
		if (inLake(tx, tz, 0.5) || onPier(tx, tz, 0.5)) [tx, tz] = [st.x, st.z];

		const mx = tx - st.x;
		const mz = tz - st.z;
		const md = Math.hypot(mx, mz);
		const step = Math.min(md, Math.min(7, md * 2.5) * dt);
		if (md > 1e-4) {
			st.x += (mx / md) * step;
			st.z += (mz / md) * step;
		}
		g.position.set(st.x, surface(st.x, st.z), st.z);
		if (!near(g, camera)) return;

		const moving = step / dt > 0.25;
		if (moving) turn(g, Math.atan2(mx, mz), 8, dt);
		else if (st.mode === 1 && p) turn(g, Math.atan2(dpx, dpz), 6, dt);
		const root = refs.root.current;
		if (root) {
			// Happy wiggle next to the explorer
			root.rotation.z = st.mode === 1 && !moving ? Math.sin(time * 7) * 0.15 : 0;
		}
		if (st.mode === 1 && !moving) wave(refs, time);
		else stride(refs, time * 1.6, moving);
		if (root) root.position.y = moving ? Math.abs(Math.sin(time * 12)) * 0.16 : 0;
		blink(refs.eyes.current, time, npc.seed);
	});

	return (
		<group ref={group} scale={npc.scale ?? 0.5}>
			<BotBody tint={npc.tint} refs={refs}>
				<Accessories gear={npc.gear} />
			</BotBody>
		</group>
	);
};

/* ---------- Chatting groups ---------- */

/*
 * Bubble icons as SVG path data (24×24, stroked), drawn onto the bubble's
 * canvas with Path2D. Shapes after Lucide (ISC licence): lightbulb, chart,
 * zap, bot, message, hand.
 */
const ICON_PATHS: Record<string, string> = {
	idea: "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5 M9 18h6 M10 22h4",
	chart: "M3 3v16a2 2 0 0 0 2 2h16 M18 17V9 M13 17V5 M8 17v-3",
	spark: "M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z",
	bot: "M12 8V4H8 M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z M2 14h2 M20 14h2 M15 13v2 M9 13v2",
	talk: "M7.9 20A9 9 0 1 0 4 16.1L2 22Z M8 12h.01 M12 12h.01 M16 12h.01",
	hello:
		"M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2 M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2 M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8 M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15",
};
const ICONS = ["idea", "chart", "spark", "bot", "talk"];
const WAVE_ICON = "hello";
const iconTextures = new Map<string, THREE.CanvasTexture>();
const iconTexture = (icon: string) => {
	let tex = iconTextures.get(icon);
	if (tex) return tex;
	const c = document.createElement("canvas");
	c.width = c.height = 128;
	const ctx = c.getContext("2d")!;
	ctx.fillStyle = "rgba(10, 16, 32, 0.85)";
	ctx.strokeStyle = PALETTE.accent;
	ctx.lineWidth = 5;
	ctx.beginPath();
	ctx.roundRect(10, 8, 108, 92, 26);
	ctx.moveTo(52, 100);
	ctx.lineTo(64, 120);
	ctx.lineTo(76, 100);
	ctx.fill();
	ctx.stroke();
	// The 24-unit icon, scaled into the bubble's middle
	ctx.save();
	ctx.translate(64 - 30, 54 - 30);
	ctx.scale(2.5, 2.5);
	ctx.strokeStyle = "#e6fbff";
	ctx.lineWidth = 2;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	ctx.stroke(new Path2D(ICON_PATHS[icon]));
	ctx.restore();
	tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	iconTextures.set(icon, tex);
	return tex;
};

interface ChatShared {
	speaker: number;
	notice: boolean;
	px: number;
	pz: number;
}

const ChatMember: React.FC<{
	index: number;
	pos: [number, number, number];
	face: number;
	tint: string;
	gear?: Gear[];
	scale: number;
	seed: number;
	shared: ChatShared;
	center: Pt;
}> = ({ index, pos, face, tint, gear, scale, seed, shared, center }) => {
	const refs = useBotRefs();
	const group = useRef<THREE.Group>(null);
	useFrame(({ clock }, delta) => {
		const g = group.current;
		if (!g || !g.parent?.visible) return;
		const dt = Math.min(delta, 0.1);
		const time = clock.elapsedTime;
		const speaking = shared.speaker === index && !shared.notice;
		// Local yaw; the parent group is not rotated
		const wx = center.x + pos[0];
		const wz = center.z + pos[2];
		turn(g, shared.notice ? Math.atan2(shared.px - wx, shared.pz - wz) : face, 4, dt);
		stride(refs, time, false);
		const root = refs.root.current;
		if (shared.notice && index === 0) wave(refs, time);
		else if (speaking) {
			refs.armR.current?.rotation.set(-0.5 + Math.sin(time * 5 + seed) * 0.35, 0, 0.5);
			refs.armL.current?.rotation.set(-0.3 + Math.sin(time * 4) * 0.2, 0, -0.3);
		}
		if (root) root.rotation.x = speaking ? Math.sin(time * 6) * 0.05 : Math.max(0, Math.sin(time * 1.3 + seed * 2)) * 0.08;
		blink(refs.eyes.current, time, seed + index);
	});
	return (
		<group ref={group} position={pos} rotation={[0, face, 0]} scale={scale}>
			<BotBody tint={tint} refs={refs}>
				<Accessories gear={gear} />
			</BotBody>
		</group>
	);
};

const CHAT_TINTS = ["#8b9bc0", "#c4b5fd", "#7dd3c0", "#f0abfc", "#a3b0cf"];
const CHAT_GEAR: Gear[][] = [["helmet"], ["pack", "antenna"], ["visor"], ["lantern"], []];

/** Two or three bots in a huddle, taking turns with icon bubbles */
const Chat: React.FC<Props> = ({ npc, surface, follow }) => {
	const group = useRef<THREE.Group>(null);
	const bubble = useRef<THREE.Sprite>(null);
	const shared = useRef<ChatShared>({ speaker: 0, notice: false, px: 0, pz: 0 }).current;
	const n = npc.count ?? 3;
	const cy = surface(npc.a.x, npc.a.z);
	const members = useMemo(
		() =>
			Array.from({ length: n }, (_, i) => {
				const ang = npc.seed + (i / n) * Math.PI * 2;
				const x = Math.cos(ang) * 1.05;
				const z = Math.sin(ang) * 1.05;
				return {
					pos: [x, surface(npc.a.x + x, npc.a.z + z) - cy, z] as [number, number, number],
					face: Math.atan2(-x, -z),
					tint: CHAT_TINTS[(i + Math.floor(npc.seed)) % CHAT_TINTS.length],
					gear: CHAT_GEAR[(i * 2 + Math.floor(npc.seed)) % CHAT_GEAR.length],
					scale: 0.9 + ((i * 37 + npc.seed * 13) % 5) * 0.06,
				};
			}),
		[n, npc.seed, npc.a.x, npc.a.z, surface, cy],
	);
	const last = useRef("");
	const lastTurn = useRef(-1);

	useFrame(({ clock, camera }) => {
		const g = group.current;
		if (!g || !near(g, camera)) return;
		const time = clock.elapsedTime;
		const p = follow.current?.currPos;
		const d = p ? Math.hypot(p.x - npc.a.x, p.z - npc.a.z) : 1e4;
		const notice = d < 6;
		// Noticing the explorer, the huddle says hello together
		if (notice && !shared.notice) greet(npc.seed * 3, d, n > 1);
		shared.notice = notice;
		if (p) [shared.px, shared.pz] = [p.x, p.z];
		const turnLen = 2.6;
		const k = Math.floor((time + npc.seed * 3) / turnLen);
		shared.speaker = shared.notice ? 0 : k % n;
		// Each new line in the conversation is heard, in that robot's own voice
		if (!shared.notice && k !== lastTurn.current) {
			if (lastTurn.current !== -1) chatter(npc.seed * 5 + shared.speaker * 2.3, k * 3 + Math.floor(npc.seed), d);
			lastTurn.current = k;
		}
		const icon = shared.notice ? WAVE_ICON : ICONS[(k * 3 + Math.floor(npc.seed)) % ICONS.length];
		const sp = bubble.current;
		if (sp) {
			const m = members[shared.speaker];
			// A short gap between lines
			const frac = ((time + npc.seed * 3) % turnLen) / turnLen;
			sp.visible = shared.notice || frac < 0.8;
			sp.position.set(m.pos[0], m.pos[1] + 1.75 * m.scale + Math.sin(time * 3) * 0.03, m.pos[2]);
			if (icon !== last.current) {
				last.current = icon;
				(sp.material as THREE.SpriteMaterial).map = iconTexture(icon);
				(sp.material as THREE.SpriteMaterial).needsUpdate = true;
			}
		}
	});

	return (
		<group ref={group} position={[npc.a.x, cy, npc.a.z]}>
			{members.map((m, i) => (
				<ChatMember key={i} index={i} {...m} seed={npc.seed} shared={shared} center={npc.a} />
			))}
			<sprite ref={bubble} scale={[0.8, 0.8, 1]}>
				<spriteMaterial transparent depthWrite={false} />
			</sprite>
		</group>
	);
};

/*
 * Drones of the fleet: the explorer drone's model in other colours, each on a
 * flight of its own. With a b point it patrols a ↔ b weaving a little;
 * otherwise it circles a, flies figure eights over it, or swings round a
 * wide oval (by seed). They lean into their turns and follow the ground's
 * height smoothly, and stay visible from further than the bots (they fly).
 */
const DRONE_CULL = 170;

const flightAt = (npc: Npc, t: number, out: THREE.Vector3) => {
	const r = npc.radius ?? 7;
	if (npc.b) {
		const u = (1 - Math.cos(t * 0.5)) / 2;
		const dx = npc.b.x - npc.a.x;
		const dz = npc.b.z - npc.a.z;
		const len = Math.hypot(dx, dz) || 1;
		const weave = Math.sin(t * 1.3) * 2.2;
		return out.set(npc.a.x + dx * u - (dz / len) * weave, 0, npc.a.z + dz * u + (dx / len) * weave);
	}
	const pattern = Math.floor(npc.seed) % 3;
	if (pattern === 1) return out.set(npc.a.x + Math.sin(t) * r, 0, npc.a.z + Math.sin(t) * Math.cos(t) * r);
	if (pattern === 2) return out.set(npc.a.x + Math.cos(t) * r * 1.6, 0, npc.a.z + Math.sin(t) * r * 0.8);
	return out.set(npc.a.x + Math.cos(t) * r, 0, npc.a.z + Math.sin(t) * r);
};

const Drone: React.FC<Props> = ({ npc, surface }) => {
	const group = useRef<THREE.Group>(null);
	const body = useRef<THREE.Group>(null);
	const rotors = useRef<(THREE.Object3D | null)[]>([]);
	const st = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Vector3(), y: NaN, yaw: 0, roll: 0, spin: npc.seed }), [npc.seed]);
	const alt = npc.alt ?? 12;
	const speed = npc.b ? 1 : 0.32 + (npc.seed % 1) * 0.1;

	useFrame(({ clock, camera }, delta) => {
		const g = group.current;
		if (!g) return;
		const t = clock.elapsedTime * speed + npc.seed * 2.1;
		flightAt(npc, t, st.p);
		flightAt(npc, t + 0.05, st.q);
		// Ground-following height, eased so slopes don't jolt it
		const ground = surface(st.p.x, st.p.z) + alt + Math.sin(t * 1.7) * 0.5;
		st.y = Number.isNaN(st.y) ? ground : st.y + (ground - st.y) * Math.min(1, delta * 1.5);
		g.position.set(st.p.x, st.y, st.p.z);
		const dx = st.q.x - st.p.x;
		const dz = st.q.z - st.p.z;
		if (dx * dx + dz * dz > 1e-8) {
			const yaw = Math.atan2(dx, dz);
			let d = yaw - st.yaw;
			d = Math.atan2(Math.sin(d), Math.cos(d));
			st.yaw += d;
			// Bank into the turn: the faster it turns, the more it leans
			st.roll += (THREE.MathUtils.clamp(-d * 6, -0.4, 0.4) - st.roll) * Math.min(1, delta * 4);
		}
		g.rotation.set(0, st.yaw, 0);
		if (!near(g, camera)) {
			const cx = g.position.x - camera.position.x;
			const cz = g.position.z - camera.position.z;
			g.visible = cx * cx + cz * cz < DRONE_CULL * DRONE_CULL;
		}
		if (!g.visible) return;
		body.current?.rotation.set(0.16, 0, st.roll);
		st.spin += delta * 40;
		spinRotors(rotors.current, st.spin);
	});

	return (
		<group ref={group}>
			<group ref={body} scale={npc.scale ?? 1.5}>
				<DroneBody tint={npc.tint} rotors={rotors} />
			</group>
		</group>
	);
};

const KIND: Record<Npc["kind"], React.FC<Props>> = { waver: Waver, walker: Walker, drone: Drone, guard: Guard, tech: Tech, fisher: Fisher, pet: Pet, chat: Chat };

/** `full` = false (low quality) leaves out the bots marked extra */
const Npcs: React.FC<{ npcs: Npc[]; surface: Surface; follow: Follow; full: boolean }> = ({ npcs, surface, follow, full }) => (
	<>
		{npcs
			.filter((n) => full || !n.extra)
			.map((n, i) => {
				const Model = KIND[n.kind];
				return <Model key={`${n.kind}-${n.seed}-${i}`} npc={n} surface={surface} follow={follow} />;
			})}
	</>
);

export default Npcs;
